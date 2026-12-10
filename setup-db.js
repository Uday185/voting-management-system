const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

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

async function setupDatabase() {
  console.log('====================================================');
  console.log('📦 ADBMS Database Initializer');
  console.log('====================================================');

  const host = process.env.DB_HOST || 'localhost';
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD || '';
  const port = parseInt(process.env.DB_PORT || '3306', 10);

  console.log(`Connecting to MySQL server at ${host}:${port} as ${user}...`);

  try {
    const conn = await mysql.createConnection({
      host,
      user,
      password,
      port,
      multipleStatements: true
    });

    console.log('✓ Connected to MySQL server.');

    // 1. Create database
    await conn.query('DROP DATABASE IF EXISTS voting;');
    await conn.query('CREATE DATABASE voting;');
    await conn.query('USE voting;');

    // 2. Create tables
    await conn.query(`
      CREATE TABLE voters (
          voter_id VARCHAR(100) PRIMARY KEY,
          name VARCHAR(100) NOT NULL UNIQUE,
          passwords VARCHAR(255) NOT NULL,
          status VARCHAR(20) DEFAULT 'Active',
          CHECK (status IN ('Active', 'Inactive'))
      );

      CREATE TABLE admins (
          admin_id INT PRIMARY KEY AUTO_INCREMENT,
          username VARCHAR(100) NOT NULL UNIQUE,
          passwords VARCHAR(255) NOT NULL
      );

      CREATE TABLE election (
          election_id INT PRIMARY KEY,
          name VARCHAR(100) NOT NULL,
          position_name VARCHAR(100) NOT NULL,
          description VARCHAR(500),
          start_date DATE NOT NULL,
          end_date DATE NOT NULL,
          status VARCHAR(20) DEFAULT 'Upcoming',
          CHECK (end_date >= start_date),
          CHECK (status IN ('Upcoming', 'Active', 'Completed', 'Cancelled'))
      );

      CREATE TABLE parties (
          party_id INT PRIMARY KEY,
          party_name VARCHAR(100) NOT NULL UNIQUE,
          symbol VARCHAR(100) NOT NULL,
          color VARCHAR(20) NOT NULL,
          logo VARCHAR(100) NOT NULL
      );

      CREATE TABLE election_parties (
          election_id INT NOT NULL,
          party_id INT NOT NULL,
          PRIMARY KEY (election_id, party_id),
          FOREIGN KEY (election_id) REFERENCES election(election_id),
          FOREIGN KEY (party_id) REFERENCES parties(party_id)
      );

      CREATE TABLE candidates (
          candidate_id INT PRIMARY KEY,
          candidate_name VARCHAR(100) NOT NULL,
          party_id INT NOT NULL,
          election_id INT NOT NULL,
          UNIQUE (candidate_id, election_id),
          FOREIGN KEY (party_id) REFERENCES parties(party_id),
          FOREIGN KEY (election_id) REFERENCES election(election_id)
      );

      CREATE TABLE votes (
          vote_id INT PRIMARY KEY AUTO_INCREMENT,
          voter_id VARCHAR(100) NOT NULL,
          election_id INT NOT NULL,
          candidate_id INT NOT NULL,
          vote_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE (voter_id, election_id),
          FOREIGN KEY (voter_id) REFERENCES voters(voter_id),
          FOREIGN KEY (election_id) REFERENCES election(election_id),
          FOREIGN KEY (candidate_id, election_id) REFERENCES candidates(candidate_id, election_id)
      );

      CREATE TABLE audit_log (
          log_id INT PRIMARY KEY AUTO_INCREMENT,
          action_type VARCHAR(50) NOT NULL,
          voter_id VARCHAR(100),
          action_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

          ALTER TABLE voters
            ADD COLUMN email VARCHAR(150),
            ADD COLUMN phone VARCHAR(25);

          CREATE TABLE temporary_vote_import (
            import_id INT PRIMARY KEY AUTO_INCREMENT,
            voter_id VARCHAR(100),
            candidate_id INT,
            imported_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          );

          INSERT INTO temporary_vote_import(voter_id, candidate_id)
          VALUES ('demo-voter', 0);
          TRUNCATE TABLE temporary_vote_import;
    `);
    console.log('✓ Tables created.');

    // 3. Insert sample data
    await conn.query(`
      INSERT INTO voters(voter_id, name, passwords, status) VALUES
      ('26kju01', 'Uday', '26007', 'Active'),
      ('26kju02', 'Raj ', '12345', 'Active'),
      ('26kju03', 'Preethi', '54321', 'Active'),
      ('26kju04', 'Ashavathi', '67890', 'Active'),
      ('26kju05', 'Sree lakshmi', '98765', 'Active'),
      ('26kju06', 'Abnindra', '76594', 'Active'),
      ('26kju07','Prayag','76301','Active'),
      ('26kju08','Abhiya','76409','Inactive'),
      ('26kju09','Shreyans','74814','Active'),
      ('26kju10','Abhay','938457','Active');

      INSERT INTO admins(username, passwords) VALUES
      ('velumargan', 'admin@123'),
      ('R Kumar', 'admin@453'),
      ('Mugranatham','admin@789'),
      ('Libin','admin@121');

      INSERT INTO election(election_id, name, position_name, description, start_date, end_date, status) VALUES
      (101, 'President Election', 'President', 'Choose the student body president.', '2026-08-01', '2026-08-03', 'Active'),
      (102, 'Vice President Election', 'Vice President', 'Choose the student body vice president.', '2026-08-02', '2026-08-04', 'Active'),
      (103, 'General Secretary Election', 'General Secretary', 'Choose the general secretary.', '2026-08-02', '2026-08-04', 'Upcoming'),
      (104, 'Sports Secretary Election', 'Sports Secretary', 'Choose the sports secretary.', '2026-09-15', '2026-09-16', 'Upcoming'),
      (105, 'Cultural Secretary Election', 'Cultural Secretary', 'Choose the cultural secretary.', '2026-09-15', '2026-09-16', 'Upcoming'),
      (106, 'Treasurer Election', 'Treasurer', 'Choose the treasurer for the student council.', '2026-09-10', '2026-09-11', 'Upcoming'),
      (107, 'Literary Club Election', 'Literary Club President', 'Choose the president for the literary club.', '2026-09-15', '2026-09-16', 'Active'),
      (108, 'Science Club Election', 'Science Club President', 'Choose the president for the science club.', '2026-09-15', '2026-09-16', 'Active'),
      (109, 'Art Club Election', 'Art Club President', 'Choose the president for the art club.', '2026-09-15', '2026-09-16', 'Active'),
      (110, 'Music Club Election', 'Music Club President', 'Choose the president for the music club.', '2026-09-15', '2026-09-16', 'Active'),
      (111, 'Placement Representative Election', 'Placement President', 'Choose the president for placement club.', '2026-09-15', '2026-09-16', 'Active'),
      (112, 'Threater club election', 'Threater president', 'Choose the president for threater club.', '2026-09-15', '2026-09-16', 'Active'),
      (113, 'Dance club election', 'Dance president', 'Choose the president for dance club.', '2026-09-15', '2026-09-16', 'Active'),
      (114, 'Photography club election', 'Photography president', 'Choose the president for photography club.', '2026-09-15', '2026-09-16', 'Active'),
      (115, 'Debate club election', 'Debate president', 'Choose the president for debate club.', '2026-09-15', '2026-09-16', 'Active'),
      (116, 'Quiz club election', 'Quiz president', 'Choose the president for quiz club.', '2026-09-15', '2026-09-16', 'Active'),
      (117, 'Robotics club election', 'Robotics president', 'Choose the president for robotics club.', '2026-09-15', '2026-09-16', 'Active'),
      (118, 'Coding club election', 'Coding president', 'Choose the president for coding club.', '2026-09-15', '2026-09-16', 'Active'),
      (119, 'Environment club election', 'Environment president', 'Choose the president for environment club.', '2026-09-15', '2026-09-16', 'Active'),
      (120, 'Social service club election', 'Social service president', 'Choose the president for social service club.', '2026-09-15', '2026-09-16', 'Active'),
      (121, 'Entrepreneurship club election', 'Entrepreneurship president', 'Choose the president for entrepreneurship club.', '2026-09-15', '2026-09-16', 'Active'),
      (122, 'Health and wellness club election', 'Health and wellness president', 'Choose the president for health and wellness club.', '2026-09-15', '2026-09-16', 'Active'),
      (123, 'Language club election', 'Language president', 'Choose the president for language club.', '2026-09-15', '2026-09-16', 'Active'),
      (124, 'Travel and tourism club election', 'Travel and tourism president', 'Choose the president for travel and tourism club.', '2026-09-15', '2026-09-16', 'Active'),
      (125, 'Photography club election', 'Photography president', 'Choose the president for photography club.', '2026-09-15', '2026-09-16', 'Active'),
      (126, 'Film and media club election', 'Film and media president', 'Choose the president for film and media club.', '2026-09-15', '2026-09-16', 'Active'),
      (127, 'Gaming club election', 'Gaming president', 'Choose the president for gaming club.', '2026-09-15', '2026-09-16', 'Active'),
      (128, 'Astronomy club election', 'Astronomy president', 'Choose the president for astronomy club.', '2026-09-15', '2026-09-16', 'Active'),
      (129, 'Philosophy club election', 'Philosophy president', 'Choose the president for philosophy club.', '2026-09-15', '2026-09-16', 'Active'),
      (130, 'History club election', 'History president', 'Choose the president for history club.', '2026-09-15', '2026-09-16', 'Active');

      INSERT INTO parties VALUES
      (3001, 'President Panel', 'Lion', '#f97316', '🪷'),
      (3002, 'Vice President Panel', 'Hand', '#2563eb', '✋'),
      (3003, 'General Secretary Panel', 'Tractor', '#16a34a', '🚜'),
      (3004, 'Sports Secretary Panel', 'Fire', '#dc2626', '🔥'),
      (3005, 'Cultural Secretary Panel', 'Table', '#9333ea', '🪑'),
      (3006, 'Treasurer Panel', 'Coin', '#0891b2', '🪙'),
      (3007, 'Literary Club Panel', 'Book', '#2563eb', '📚'),
      (3008, 'Science Club Panel', 'Atom', '#059669', '⚛️'),
      (3009, 'Art Club Panel', 'Palette', '#d97706', '🎨'),
      (3010, 'Music Club Panel', 'Music Note', '#dc2626', '🎵'),
      (3011, 'Placement Panel', 'Briefcase', '#7c3aed', '💼'),
      (3012, 'Threater Panel', 'Theater Masks', '#f97316', '🎭'),
      (3013, 'Dance Panel', 'Dancer', '#2563eb', '💃'),
      (3014, 'Photography Panel', 'Camera', '#16a34a', '📷'),
      (3015, 'Debate Panel', 'Speech Balloon', '#dc2626', '💬'),
      (3016, 'Quiz Panel', 'Question Mark', '#9333ea', '❓'),
      (3017, 'Robotics Panel', 'Robot Face', '#0891b2', '🤖'),
      (3018, 'Coding Panel', 'Laptop', '#2563eb', '💻'),
      (3019, 'Environment Panel', 'Seedling', '#059669', '🌱'),
      (3020, 'Social Service Panel', 'Handshake', '#d97706', '🤝'),
      (3021, 'Entrepreneurship Panel', 'Money Bag', '#dc2626', '💰'),
      (3022, 'Health and Wellness Panel', 'Medical Symbol', '#7c3aed', '⚕️'),
      (3023, 'Language Panel', 'Globe with Meridians', '#f97316', '🌐'),
      (3024, 'Travel and Tourism Panel', 'Airplane Departure', '#2563eb', '🛫'),
      (3025, 'Film and Media Panel', 'Clapper Board', '#16a34a', '🎬'),
      (3026, 'Gaming Panel', 'Video Game', '#dc2626', '🎮'),
      (3027, 'Astronomy Panel', 'Telescope', '#9333ea', '🔭'),
      (3028, 'Philosophy Panel', 'Thinking Face', '#0891b2', '🤔'),
      (3029, 'History Panel', 'Scroll', '#2563eb', '📜'),
      (3030, 'Mathematics Panel', 'Abacus', '#059669', '🧮');

      INSERT INTO election_parties VALUES
      (101, 3001),
      (102, 3002),
      (103, 3003),
      (104, 3004),
      (105, 3005),
      (106, 3006),
      (107, 3007),
      (108, 3008),
      (109, 3009),
      (110, 3010),
      (111, 3011),
      (112, 3012),
      (113, 3013),
      (114, 3014),
      (115, 3015),
      (116, 3016),
      (117, 3017),
      (118, 3018),
      (119, 3019),
      (120, 3020),
      (121, 3021),
      (122, 3022),
      (123, 3023),
      (124, 3024),
      (125, 3025),
      (126, 3026),
      (127, 3027),
      (128, 3028),
      (129, 3029),
      (130, 3030);

      INSERT INTO candidates VALUES
      (5001, 'Eldho', 3001, 101),
      (5002, 'Devapriya', 3002, 102),
      (5003, 'Prem', 3003, 103),
      (5004, 'Gowtham', 3004, 104),
      (5005, 'Ananya', 3001, 101),
      (5006, 'Rithvik', 3001, 101),
      (5007, 'Meera', 3002, 102),
      (5008, 'Arjun', 3002, 102),
      (5009, 'Nikhil', 3003, 103),
      (5010, 'Sanjana', 3003, 103),
      (5011, 'Ishaan', 3004, 104),
      (5012, 'Kavya', 3004, 104),
      (5013, 'Rahul', 3005, 105),
      (5014, 'Diya', 3005, 105),
      (5015, 'Varun', 3006, 106),
      (5016, 'Aditi', 3006, 106),
      (5017, 'Aarav', 3007, 107),
      (5018, 'Ira', 3007, 107),
      (5019, 'Kabir', 3008, 108),
      (5020, 'Myra', 3008, 108),
      (5021, 'Vivaan', 3009, 109),
      (5022, 'Tara', 3009, 109),
      (5023, 'Reyansh', 3010, 110),
      (5024, 'Anvi', 3010, 110),
      (5025, 'Nandini', 3011, 111),
      (5026, 'Aarohi', 3011, 111),
      (5027, 'Rohan', 3012, 112),
      (5028, 'Saanvi', 3012, 112),
      (5029, 'Aditya', 3013, 113),
      (5030, 'Kiara', 3013, 113),
      (5031, 'Arnav', 3014, 114),
      (5032, 'Anaya', 3014, 114),
      (5033, 'Vivaan', 3015, 115),
      (5034, 'Aaradhya', 3015, 115),
      (5035, 'Ishaan', 3016, 116),
      (5036, 'Myra', 3016, 116),
      (5037, 'Kabir', 3017, 117),
      (5038, 'Tara', 3017, 117),
      (5039, 'Reyansh', 3018, 118),
      (5040, 'Anvi', 3018, 118),
      (5041, 'Nandini', 3019, 119),
      (5042, 'Aarohi', 3019, 119),
      (5043, 'Rohan', 3020, 120),
      (5044, 'Saanvi', 3020, 120),
      (5045, 'Aditya', 3021, 121),
      (5046, 'Kiara', 3021, 121),
      (5047, 'Arnav', 3022, 122),
      (5048, 'Anaya', 3022, 122),
      (5049, 'Vivaan', 3023, 123),
      (5050, 'Aaradhya', 3023, 123),
      (5051, 'Ishaan', 3024, 124),
      (5052, 'Myra', 3024, 124),
      (5053, 'Kabir', 3025, 125),
      (5054, 'Tara', 3025, 125),
      (5055, 'Reyansh', 3026, 126),
      (5056, 'Anvi', 3026, 126),
      (5057, 'Nandini', 3027, 127),
      (5058, 'Aarohi', 3027, 127),
      (5059, 'Rohan', 3028, 128),
      (5060, 'Saanvi', 3028, 128),
      -- Fictional AI-generated demo nominees; replace with verified names before real elections.
      (5061, 'Kavin Raj (Demo)', 3029, 129),
      (5062, 'Nila Varma (Demo)', 3029, 129),
      (5063, 'Devika Rao (Demo)', 3030, 130),
      (5064, 'Arjun Das (Demo)', 3030, 130);
    `);
    console.log('✓ Sample data inserted.');

    // 4. Create Trigger
    await conn.query(`
      CREATE TRIGGER after_vote_insert
      AFTER INSERT ON votes
      FOR EACH ROW
      BEGIN
          INSERT INTO audit_log(action_type, voter_id)
          VALUES ('VOTE CAST', NEW.voter_id);
      END
    `);
    console.log('✓ Trigger after_vote_insert created.');

    // 5. Create Function
    await conn.query(`
      CREATE FUNCTION get_vote_count(p_candidate_id INT)
      RETURNS INT
      READS SQL DATA
      BEGIN
          DECLARE total INT;
          SELECT COUNT(*) INTO total FROM votes WHERE candidate_id = p_candidate_id;
          RETURN total;
      END
    `);
    console.log('✓ Function get_vote_count created.');

    // 6. Create Procedure
    await conn.query(`
      CREATE PROCEDURE cast_vote(
          IN p_voter_id VARCHAR(100),
          IN p_election_id INT,
          IN p_candidate_id INT
      )
      BEGIN
          DECLARE voter_status VARCHAR(20);
          DECLARE election_status VARCHAR(20);
          DECLARE candidate_exists INT DEFAULT 0;

          SELECT status INTO voter_status FROM voters WHERE voter_id = p_voter_id;

          IF voter_status IS NULL THEN
              SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Voter does not exist';
          END IF;

          IF voter_status <> 'Active' THEN
              SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Voter is inactive';
          END IF;

          SELECT status INTO election_status FROM election WHERE election_id = p_election_id;

          IF election_status IS NULL THEN
              SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Election does not exist';
          END IF;

          IF election_status <> 'Active' THEN
              SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Election is not active';
          END IF;

          SELECT COUNT(*) INTO candidate_exists FROM candidates WHERE candidate_id = p_candidate_id AND election_id = p_election_id;

          IF candidate_exists = 0 THEN
              SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Candidate does not belong to this election';
          END IF;

          INSERT INTO votes(voter_id, election_id, candidate_id) VALUES(p_voter_id, p_election_id, p_candidate_id);
      END
    `);
    console.log('✓ Procedure cast_vote created.');

    // 7. Create View
    await conn.query(`
      CREATE VIEW election_results AS
      SELECT
          e.election_id,
          e.name AS election_name,
          e.position_name,
          c.candidate_id,
          c.candidate_name,
          p.party_name,
          p.color AS party_color,
          p.logo AS party_logo,
          COUNT(v.vote_id) AS total_votes
      FROM election e
      JOIN candidates c ON e.election_id = c.election_id
      JOIN parties p ON c.party_id = p.party_id
      LEFT JOIN votes v ON c.candidate_id = v.candidate_id AND c.election_id = v.election_id
          GROUP BY e.election_id, e.name, e.position_name, c.candidate_id,
                   c.candidate_name, p.party_name, p.color, p.logo;

              CREATE VIEW election_statistics AS
              SELECT
                e.election_id,
                e.name AS election_name,
                  COUNT(cv.candidate_id) AS candidate_count,
                  COALESCE(SUM(cv.vote_count), 0) AS total_votes,
                  COALESCE(AVG(cv.vote_count), 0) AS average_votes_per_candidate,
                  COALESCE(MAX(cv.vote_count), 0) AS highest_vote_count,
                  COALESCE(MIN(cv.vote_count), 0) AS lowest_vote_count
              FROM election e
              LEFT JOIN (
                  SELECT c.candidate_id, c.election_id, COUNT(v.vote_id) AS vote_count
                  FROM candidates c
                  LEFT JOIN votes v ON v.candidate_id = c.candidate_id
                           AND v.election_id = c.election_id
                  GROUP BY c.candidate_id, c.election_id
                ) cv ON cv.election_id = e.election_id
              GROUP BY e.election_id, e.name;
    `);
    console.log('✓ View election_results created.');

    // 8. Indexes
    await conn.query(`
      CREATE INDEX idx_voter_name ON voters(name);
      CREATE INDEX idx_voter_email ON voters(email);
      CREATE INDEX idx_election_status ON election(status);
      CREATE INDEX idx_vote_election ON votes(election_id);
      CREATE INDEX idx_vote_candidate ON votes(candidate_id);
    `);
    console.log('✓ Indexes created.');

    console.log('====================================================');
    console.log('🎉 Database "voting" fully setup & seeded!');
    console.log('====================================================');

    await conn.end();
  } catch (err) {
    console.error('❌ Database setup failed:', err.message);
  }
}

setupDatabase();
