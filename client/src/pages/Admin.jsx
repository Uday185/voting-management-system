import React, { useEffect, useState } from 'react'
import { adminLogin, getVoters, getAuditLogs, getElectionTurnout } from '../api'

export default function Admin({ onAdminLogin, user }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState('')
  const [loading, setLoading] = useState(false)

  const [activeTab, setActiveTab] = useState('voters') // 'voters' or 'audit'
  const [voters, setVoters] = useState([])
  const [auditLogs, setAuditLogs] = useState([])
  const [turnout, setTurnout] = useState([])
  const [selectedElectionId, setSelectedElectionId] = useState('')

  useEffect(() => {
    if (user?.admin) {
      loadAdminData()
    }
  }, [user])

  const loadAdminData = async () => {
    try {
      const [vList, aLogs, turnoutList] = await Promise.all([
        getVoters(),
        getAuditLogs(),
        getElectionTurnout()
      ])
      setVoters(Array.isArray(vList) ? vList : [])
      setAuditLogs(Array.isArray(aLogs) ? aLogs : [])
      const elections = Array.isArray(turnoutList) ? turnoutList : []
      setTurnout(elections)
      setSelectedElectionId(current =>
        elections.some(election => String(election.election_id) === String(current))
          ? current
          : String(elections[0]?.election_id || '')
      )
    } catch (e) {
      console.error(e)
      setMsg('Unable to load administrator data. Please try again.')
    }
  }

  const selectedTurnout = turnout.find(election => String(election.election_id) === selectedElectionId)
  const eligibleVoters = Number(selectedTurnout?.eligible_voters || 0)
  const votesCast = Number(selectedTurnout?.votes_cast || 0)
  const notVoted = Number(selectedTurnout?.not_voted || 0)
  const turnoutPercentage = Math.min(100, Math.max(0, Number(selectedTurnout?.turnout_percentage || 0)))

  const handleLogin = async (e) => {
    e.preventDefault()
    setMsg('')
    setLoading(true)

    try {
      const res = await adminLogin(username, password)
      const data = await res.json().catch(() => ({}))

      if (res.ok && data.success) {
        if (onAdminLogin) await onAdminLogin()
        loadAdminData()
      } else {
        setMsg(data.error || 'Admin login failed.')
      }
    } catch (err) {
      setMsg('Network error connecting to server.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto' }}>
      {!user?.admin ? (
        <div className="login-container">
          <div className="card">
            <h2>🛡️ Admin Login Required</h2>
            {msg && <div className="alert alert-danger">{msg}</div>}

            <form onSubmit={handleLogin}>
              <div className="form-group">
                <label>Admin Username</label>
                <input 
                  className="form-control"
                  placeholder="e.g. velumargan"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  required 
                />
              </div>
              <div className="form-group">
                <label>Password</label>
                <input 
                  type="password"
                  className="form-control"
                  placeholder="Enter admin password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required 
                />
              </div>
              <button type="submit" className="btn-primary" disabled={loading}>
                {loading ? 'Logging in...' : 'Sign In as Admin'}
              </button>

              <div className="login-note">
                Use an authorized administrator account to open management records.
              </div>
            </form>
          </div>
        </div>
      ) : (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <div>
              <h2>🛡️ Administrator Management Dashboard</h2>
              <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                LoggedIn as <strong>{user.admin.username}</strong>
              </span>
            </div>
            <button className="chip" onClick={loadAdminData}>
              🔄 Refresh Data
            </button>
          </div>

          {msg && <div className="alert alert-danger" role="alert">{msg}</div>}

          <div className="admin-tabs">
            <button 
              className={`tab-btn ${activeTab === 'voters' ? 'active' : ''}`}
              onClick={() => setActiveTab('voters')}
            >
              👥 Voter Records ({voters.length})
            </button>
            <button 
              className={`tab-btn ${activeTab === 'audit' ? 'active' : ''}`}
              onClick={() => setActiveTab('audit')}
            >
              📜 MySQL Trigger Audit Log ({auditLogs.length})
            </button>
          </div>

          {activeTab === 'voters' && (
            <div className="admin-voters-layout">
              <section className="turnout-panel" aria-labelledby="turnout-title">
                <div className="turnout-heading">
                  <div>
                    <h3 id="turnout-title">Election turnout</h3>
                    <p>Active voters who have voted</p>
                  </div>
                  <select
                    className="form-control turnout-select"
                    aria-label="Choose election for turnout chart"
                    value={selectedElectionId}
                    onChange={event => setSelectedElectionId(event.target.value)}
                    disabled={turnout.length === 0}
                  >
                    {turnout.map(election => (
                      <option key={election.election_id} value={election.election_id}>
                        #{election.election_id} · {election.name}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedTurnout ? (
                  <>
                    <div
                      className="turnout-chart"
                      role="img"
                      aria-label={`${turnoutPercentage}% turnout: ${votesCast} of ${eligibleVoters} active voters voted`}
                      style={{ background: `conic-gradient(var(--primary) ${turnoutPercentage}%, #e2e8f0 ${turnoutPercentage}% 100%)` }}
                    >
                      <div className="turnout-chart-hole">
                        <strong>{turnoutPercentage}%</strong>
                        <span>turnout</span>
                      </div>
                    </div>
                    <div className="turnout-legend">
                      <div><span className="turnout-swatch voted" /> Voted <strong>{votesCast}</strong></div>
                      <div><span className="turnout-swatch pending" /> Not voted <strong>{notVoted}</strong></div>
                    </div>
                    <p className="turnout-denominator">Of {eligibleVoters} active students</p>
                  </>
                ) : (
                  <div className="alert alert-info">No election turnout data available.</div>
                )}
              </section>

              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Voter ID</th>
                      <th>Name</th>
                      <th>Status</th>
                      <th>Votes Cast</th>
                    </tr>
                  </thead>
                  <tbody>
                    {voters.map(v => (
                      <tr key={v.voter_id}>
                        <td><code>{v.voter_id}</code></td>
                        <td><strong>{v.name}</strong></td>
                        <td>
                          <span className={`status-pill ${v.status === 'Active' ? 'active' : 'upcoming'}`}>
                            {v.status || 'Active'}
                          </span>
                        </td>
                        <td>
                          {v.vote_count > 0 ? (
                            <span style={{ color: 'var(--accent-green)', fontWeight: 600 }}>✓ {v.vote_count} Vote(s)</span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>0</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {voters.length === 0 && (
                      <tr><td colSpan="4" style={{ textAlign: 'center' }}>No voter records found.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'audit' && (
            <div className="table-responsive">
              <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12 }}>
                Audit records automatically created by the MySQL Trigger <code>after_vote_insert</code> on table <code>votes</code>:
              </p>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Log ID</th>
                    <th>Action Type</th>
                    <th>Voter ID</th>
                    <th>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map(log => (
                    <tr key={log.log_id}>
                      <td><code>#{log.log_id}</code></td>
                      <td>
                        <span className="status-pill active" style={{ fontSize: 10 }}>
                          {log.action_type}
                        </span>
                      </td>
                      <td><code>{log.voter_id}</code></td>
                      <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                        {new Date(log.action_time).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                  {auditLogs.length === 0 && (
                    <tr><td colSpan="4" style={{ textAlign: 'center' }}>No audit logs recorded yet. Cast a vote to trigger log creation!</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
