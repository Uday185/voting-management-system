import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getElections, getVoterVotes } from '../api'

export default function Dashboard({ user }) {
  const [elections, setElections] = useState([])
  const [votedMap, setVotedMap] = useState({})
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    loadData()
  }, [user])

  const loadData = async () => {
    setLoading(true)
    try {
      const list = await getElections()
      setElections(Array.isArray(list) ? list : [])

      if (user?.voter) {
        const votes = await getVoterVotes()
        const map = {}
        if (Array.isArray(votes)) {
          votes.forEach(v => { map[v.election_id] = true })
        }
        setVotedMap(map)
      }
    } catch (e) {
      setError('Failed to fetch active elections from database.')
    } finally {
      setLoading(false)
    }
  }

  const normalizedSearch = searchTerm.trim().toLowerCase()
  const filteredElections = elections.filter(election =>
    [election.name, election.position_name, election.description, election.party_name]
      .some(value => String(value || '').toLowerCase().includes(normalizedSearch))
  )

  return (
    <div>
      <div className="card">
        <div className="election-toolbar">
          <h2>Available Elections</h2>
          <label className="election-search">
            <span className="sr-only">Search elections</span>
            <input
              className="form-control"
              type="search"
              placeholder="Search by election or position"
              value={searchTerm}
              onChange={event => setSearchTerm(event.target.value)}
            />
          </label>
        </div>
        <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>
          Select an active election below to cast your ballot securely via MySQL stored procedures.
        </p>

        {error && <div className="alert alert-danger">{error}</div>}

        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>Loading elections from MySQL...</div>
        ) : elections.length === 0 ? (
          <div className="alert alert-info">No elections found in database.</div>
        ) : filteredElections.length === 0 ? (
          <div className="alert alert-info">No elections match “{searchTerm}”.</div>
        ) : (
          <div className="elections-grid">
            {filteredElections.map(e => {
              const hasVoted = votedMap[e.id]
              const isActive = e.status === 'Active'

              return (
                <div key={e.id} className="election-card">
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className={`status-pill ${hasVoted ? 'voted' : isActive ? 'active' : 'upcoming'}`}>
                        {hasVoted ? '✓ Voted' : e.status || 'Active'}
                      </span>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>ID #{e.id}</span>
                    </div>
                    <h3 style={{ marginTop: 12, fontSize: 18, fontWeight: 600 }}>
                      {e.party_logo && <span style={{ marginRight: 8 }}>{e.party_logo}</span>}
                      {e.name}
                    </h3>
                    {e.position_name && (
                      <div style={{ color: e.party_color || 'var(--text-muted)', fontSize: 13, fontWeight: 600 }}>
                        {e.position_name}{e.party_name ? ` · ${e.party_name}` : ''}
                      </div>
                    )}
                    {e.description && (
                      <div style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 8 }}>
                        {e.description}
                      </div>
                    )}
                    
                    {e.start_date && (
                      <div className="date-info">
                        🗓️ {new Date(e.start_date).toLocaleDateString()} — {new Date(e.end_date).toLocaleDateString()}
                      </div>
                    )}
                  </div>

                  <div style={{ marginTop: 20, display: 'flex', gap: 10 }}>
                    {isActive && !hasVoted && (
                      <Link to={`/vote/${e.id}`} className="btn-primary" style={{ textDecoration: 'none', textAlign: 'center', flex: 1 }}>
                        Cast Vote
                      </Link>
                    )}
                    
                    {hasVoted && (
                      <div className="alert alert-success" style={{ margin: 0, padding: '8px 12px', flex: 1, fontSize: 13, justifyContent: 'center' }}>
                        ✓ Vote Recorded
                      </div>
                    )}

                    <Link to="/results" className="chip" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '10px 14px' }}>
                      📊 Results
                    </Link>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
