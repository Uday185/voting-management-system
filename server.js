const express = require('express');
const mysql = require('mysql2/promise');
const session = require('express-session');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');

// Auto-load .env file if present
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  const envLines = fs.readFileSync(envPath, 'utf8').split('\n');
  envLines.forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const [key, ...vals] = trimmed.split('=');
      if (key && vals.length > 0) {
        const k = key.trim();
        const v = vals.join('=').trim().replace(/^["']|["']$/g, '');
        if (!process.env[k]) {
          process.env[k] = v;
        }
      }
    }
  });
}

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV === 'production' && !process.env.SESSION_SECRET) {
  throw new Error('SESSION_SECRET must be configured in production.');
}

const sessionSecret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.SESSION_SECRET) {
  console.warn('SESSION_SECRET is not configured; using a temporary secret for this process.');
}

app.use(session({
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 1000 * 60 * 60 * 2
  }
}));

// Configure DB pool using environment variables or defaults
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'your_db_password',
  database: process.env.DB_NAME || 'voting',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Helper middleware for session check
function requireAuthenticated(req, res, next) {
  if (req.session && (req.session.voter || req.session.admin)) {
    res.set('Cache-Control', 'no-store');
    return next();
  }
  return res.status(401).json({ error: 'Authentication required' });
}

function requireVoter(req, res, next) {
  if (req.session && req.session.voter) {
    res.set('Cache-Control', 'no-store');
    return next();
  }
  return res.status(401).json({ error: 'Voter authentication required' });
}

function requireAdmin(req, res, next) {
  if (req.session && req.session.admin) {
    res.set('Cache-Control', 'no-store');
    return next();
  }
  return res.status(401).json({ error: 'Admin authentication required' });
}

function establishSession(req, role, principal) {
  return new Promise((resolve, reject) => {
    req.session.regenerate(err => {
      if (err) return reject(err);
      req.session[role] = principal;
      req.session.save(saveError => saveError ? reject(saveError) : resolve());
    });
  });
}

// GET /api/user/me - current session details
app.get('/api/user/me', (req, res) => {
  res.json({
    voter: req.session.voter || null,
    admin: req.session.admin || null
  });
});

// POST /api/logout - destroy session
app.post('/api/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) return res.status(500).json({ error: 'Failed to log out' });
    res.clearCookie('connect.sid');
    res.json({ success: true, message: 'Logged out successfully' });
  });
});

// POST /api/login - voter login
app.post('/api/login', async (req, res) => {
  const voter_id = req.body.voter_id || req.body.voterId;
  const password = req.body.password;

  if (!voter_id || !password) {
    return res.status(400).json({ error: 'Voter ID and Password are required' });
  }

  try {
    // Check voters table supporting ADBMS PROJECT.sql schema (column: passwords or password)
    const [rows] = await pool.query('SELECT * FROM voters WHERE voter_id = ?', [voter_id]);
    
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid Voter ID or Password' });
    }

    const voter = rows[0];
    const storedPass = voter.passwords !== undefined ? voter.passwords : voter.password;

    if (storedPass !== password) {
      return res.status(401).json({ error: 'Invalid Voter ID or Password' });
    }

    // Check status if available
    if (voter.status && voter.status !== 'Active') {
      return res.status(403).json({ error: 'Voter account is inactive' });
    }

    const authenticatedVoter = {
      voter_id: voter.voter_id,
      name: voter.name,
      status: voter.status || 'Active'
    };
    await establishSession(req, 'voter', authenticatedVoter);

    res.json({
      success: true,
      message: 'Login successful',
      voter: authenticatedVoter
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Unable to sign in right now. Please try again later.' });
  }
});

// GET /api/voter/votes - get elections voter has already voted in
app.get('/api/voter/votes', requireVoter, async (req, res) => {
  const voter_id = req.session.voter.voter_id;
  try {
    const [rows] = await pool.query('SELECT election_id, candidate_id, vote_time FROM votes WHERE voter_id = ?', [voter_id]);
    res.json(rows);
  } catch (err) {
    console.error('Error fetching voter votes:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

// POST /api/vote - cast a vote using stored procedure cast_vote()
app.post('/api/vote', requireVoter, async (req, res) => {
  const voter_id = req.session.voter.voter_id;
  const { election_id, candidate_id } = req.body;

  if (!election_id || !candidate_id) {
    return res.status(400).json({ error: 'election_id and candidate_id are required' });
  }

  try {
    try {
      await pool.query('CALL cast_vote(?, ?, ?)', [voter_id, election_id, candidate_id]);
      return res.json({ success: true, message: 'Vote successfully recorded!' });
    } catch (procErr) {
      if (procErr.code === 'ER_DUP_ENTRY' || procErr.errno === 1062) {
        return res.status(403).json({ error: 'You have already voted in this election' });
      }
      if (procErr.sqlState === '45000') {
        return res.status(400).json({ error: procErr.sqlMessage || procErr.message });
      }
      
      if (procErr.code === 'ER_SP_DOES_NOT_EXIST') {
        const conn = await pool.getConnection();
        try {
          await conn.beginTransaction();
          const [existing] = await conn.query('SELECT * FROM votes WHERE voter_id = ? AND election_id = ?', [voter_id, election_id]);
          if (existing.length > 0) {
            await conn.rollback();
            return res.status(403).json({ error: 'You have already voted in this election' });
          }
          await conn.query('INSERT INTO votes (voter_id, election_id, candidate_id) VALUES (?, ?, ?)', [voter_id, election_id, candidate_id]);
          await conn.commit();
          return res.json({ success: true, message: 'Vote successfully recorded!' });
        } catch (fallbackErr) {
          await conn.rollback();
          throw fallbackErr;
        } finally {
          conn.release();
        }
      }
      throw procErr;
    }
  } catch (err) {
    console.error('Vote error:', err);
    res.status(500).json({ error: err.sqlMessage || err.message || 'Server error while casting vote' });
  }
});

// GET /api/elections - list elections
app.get('/api/elections', requireAuthenticated, async (req, res) => {
  try {
    let rows;
    try {
      [rows] = await pool.query(`
        SELECT e.election_id AS id, e.name, e.position_name, e.description, e.start_date, e.end_date, e.status,
               p.party_name, p.color AS party_color, p.logo AS party_logo
        FROM election e
        LEFT JOIN election_parties ep ON ep.election_id = e.election_id
        LEFT JOIN parties p ON p.party_id = ep.party_id
      `);
    } catch (e) {
      [rows] = await pool.query('SELECT id, name, active FROM elections');
      rows = rows.map(r => ({ id: r.id, name: r.name, status: r.active ? 'Active' : 'Completed' }));
    }
    res.json(rows);
  } catch (err) {
    console.error('Elections error:', err);
    res.status(500).json({ error: 'Failed to fetch elections' });
  }
});

// GET /api/candidates?election_id=101 - list candidates with party info
app.get('/api/candidates', requireAuthenticated, async (req, res) => {
  const election_id = req.query.election_id;
  if (!election_id) {
    return res.status(400).json({ error: 'election_id is required' });
  }

  try {
    let rows;
    try {
      [rows] = await pool.query(
        `SELECT c.candidate_id AS id, c.candidate_name AS name, c.election_id, 
                  p.party_id, p.party_name, p.symbol, p.color AS party_color, p.logo AS party_logo,
                  e.position_name
         FROM candidates c
         LEFT JOIN parties p ON c.party_id = p.party_id
                LEFT JOIN election e ON c.election_id = e.election_id
         WHERE c.election_id = ?`,
        [election_id]
      );
    } catch (e) {
      [rows] = await pool.query('SELECT id, name, election_id FROM candidates WHERE election_id = ?', [election_id]);
    }
    res.json(rows);
  } catch (err) {
    console.error('Candidates error:', err);
    res.status(500).json({ error: 'Failed to fetch candidates' });
  }
});

// GET /api/results?election_id=101 - aggregated results
app.get('/api/results', requireAuthenticated, async (req, res) => {
  const election_id = req.query.election_id;

  try {
    let rows;
    try {
      if (election_id) {
        [rows] = await pool.query('SELECT * FROM election_results WHERE election_id = ?', [election_id]);
      } else {
        [rows] = await pool.query('SELECT * FROM election_results');
      }
    } catch (viewErr) {
      if (!election_id) {
        return res.status(400).json({ error: 'election_id is required' });
      }
      [rows] = await pool.query(
        `SELECT c.candidate_id, c.candidate_name, p.party_name,
                p.color AS party_color, p.logo AS party_logo,
                e.position_name, COUNT(v.vote_id) AS total_votes
         FROM candidates c
         JOIN parties p ON c.party_id = p.party_id
         JOIN election e ON c.election_id = e.election_id
         LEFT JOIN votes v ON c.candidate_id = v.candidate_id AND c.election_id = v.election_id
         WHERE c.election_id = ?
         GROUP BY c.candidate_id, c.candidate_name, p.party_name, p.color, p.logo, e.position_name`,
        [election_id]
      );
    }

    res.json(rows);
  } catch (err) {
    console.error('Results error:', err);
    res.status(500).json({ error: 'Failed to fetch results' });
  }
});

// POST /api/admin/login - admin login
app.post('/api/admin/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }

  try {
    const [rows] = await pool.query('SELECT * FROM admins WHERE username = ?', [username]);
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid admin credentials' });
    }

    const admin = rows[0];
    const storedPass = admin.passwords !== undefined ? admin.passwords : admin.password;

    if (storedPass !== password) {
      return res.status(401).json({ error: 'Invalid admin credentials' });
    }

    const authenticatedAdmin = { username: admin.username, admin_id: admin.admin_id || 1 };
    await establishSession(req, 'admin', authenticatedAdmin);
    res.json({ success: true, message: 'Admin login successful', admin: authenticatedAdmin });
  } catch (err) {
    console.error('Admin login error:', err);
    res.status(500).json({ error: 'Unable to sign in right now. Please try again later.' });
  }
});

// GET /api/admin/voters - list all voters and vote count
app.get('/api/admin/voters', requireAdmin, async (req, res) => {
  try {
    let rows;
    try {
      [rows] = await pool.query(
        `SELECT v.voter_id, v.name, v.status, COUNT(vt.vote_id) AS vote_count
         FROM voters v
         LEFT JOIN votes vt ON v.voter_id = vt.voter_id
         GROUP BY v.voter_id, v.name, v.status`
      );
    } catch (e) {
      [rows] = await pool.query('SELECT voter_id, name, voted FROM voters');
    }
    res.json(rows);
  } catch (err) {
    console.error('Admin voters error:', err);
    res.status(500).json({ error: 'Failed to fetch voters' });
  }
});

app.get('/api/admin/turnout', requireAdmin, async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT e.election_id, e.name,
             eligible.eligible_voters,
             COALESCE(vote_counts.votes_cast, 0) AS votes_cast,
             GREATEST(eligible.eligible_voters - COALESCE(vote_counts.votes_cast, 0), 0) AS not_voted,
             ROUND(
               CASE WHEN eligible.eligible_voters = 0 THEN 0
                    ELSE COALESCE(vote_counts.votes_cast, 0) * 100.0 / eligible.eligible_voters
               END,
               1
             ) AS turnout_percentage
      FROM election e
      CROSS JOIN (
        SELECT COUNT(*) AS eligible_voters
        FROM voters
        WHERE status = 'Active'
      ) eligible
      LEFT JOIN (
        SELECT vt.election_id, COUNT(DISTINCT vt.voter_id) AS votes_cast
        FROM votes vt
        JOIN voters v ON v.voter_id = vt.voter_id
        WHERE v.status = 'Active'
        GROUP BY vt.election_id
      ) vote_counts ON vote_counts.election_id = e.election_id
      ORDER BY e.election_id
    `);
    res.json(rows);
  } catch (err) {
    console.error('Turnout error:', err);
    res.status(500).json({ error: 'Failed to fetch election turnout' });
  }
});

// GET /api/admin/audit-log - audit logs from MySQL trigger
app.get('/api/admin/audit-log', requireAdmin, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM audit_log ORDER BY action_time DESC LIMIT 100');
    res.json(rows);
  } catch (err) {
    console.error('Audit log error:', err);
    res.status(500).json({ error: 'Failed to fetch audit logs' });
  }
});

// Start server
const PORT = process.env.PORT || 3001;
const clientBuild = path.join(__dirname, 'client', 'dist');
app.use(express.static(clientBuild));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(clientBuild, 'index.html'), err => {
    if (err) next(err);
  });
});

app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`🚀 ADBMS Voting System Server running on http://localhost:${PORT}`);
  console.log(`====================================================`);
});
