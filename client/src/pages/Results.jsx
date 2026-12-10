import React, { useEffect, useState } from 'react'
import { getResults, getElections } from '../api'

export default function Results() {
  const [elections, setElections] = useState([])
  const [selectedElectionId, setSelectedElectionId] = useState('101')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    loadElections()
  }, [])

  useEffect(() => {
    if (selectedElectionId) {
      loadResults(selectedElectionId)
    }
  }, [selectedElectionId])

  const loadElections = async () => {
    try {
      const list = await getElections()
      if (Array.isArray(list) && list.length > 0) {
        setElections(list)
        setSelectedElectionId(String(list[0].id))
      }
    } catch (e) {
      setError('Unable to load available elections. Please try again.')
    }
  }

  const loadResults = async (eId) => {
    setLoading(true)
    setError('')
    try {
      const data = await getResults(eId)
      setResults(Array.isArray(data) ? data : [])
    } catch (e) {
      setError('Failed to fetch election results from database.')
    } finally {
      setLoading(false)
    }
  }

  // Calculate total votes and highest candidate
  const totalVotesCast = results.reduce((sum, r) => sum + (parseInt(r.total_votes || r.votes || 0, 10)), 0)
  const maxVotes = results.reduce((max, r) => Math.max(max, parseInt(r.total_votes || r.votes || 0, 10)), 0)

  return (
    <div style={{ maxWidth: 850, margin: '0 auto' }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <h2>Live Election Analytics</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <label style={{ fontSize: 13, color: 'var(--text-muted)' }}>Select Election:</label>
            <select 
              className="form-control"
              style={{ width: 'auto', padding: '6px 12px' }}
              value={selectedElectionId}
              onChange={e => setSelectedElectionId(e.target.value)}
            >
              {elections.map(e => (
                <option key={e.id} value={e.id}>
                  #{e.id} — {e.name}
                </option>
              ))}
              {elections.length === 0 && <option value="101">President Election (#101)</option>}
            </select>

            <button className="chip" onClick={() => loadResults(selectedElectionId)}>
              🔄 Refresh
            </button>
          </div>
        </div>

        {error && <div className="alert alert-danger">{error}</div>}

        <div style={{ margin: '16px 0', padding: 16, background: 'var(--surface-subtle)', borderRadius: 10, display: 'flex', justifyContent: 'space-around', textAlign: 'center' }}>
          <div>
            <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--primary)' }}>{totalVotesCast}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Total Votes Cast</div>
          </div>
          <div>
            <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--secondary)' }}>{results.length}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Candidates</div>
          </div>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>Loading results from view election_results...</div>
        ) : results.length === 0 ? (
          <div className="alert alert-info">No votes recorded yet for this election.</div>
        ) : (
          <div className="results-list">
            {results.map((r, idx) => {
              const voteCount = parseInt(r.total_votes || r.votes || 0, 10)
              const percentage = totalVotesCast > 0 ? ((voteCount / totalVotesCast) * 100).toFixed(1) : 0
              const isWinner = voteCount > 0 && voteCount === maxVotes

              return (
                <div key={r.candidate_id || idx} className="result-item">
                  <div className="result-header">
                    <div>
                        <span style={{ fontWeight: 600, fontSize: 16, color: r.party_color || undefined }}>
                          {r.party_logo && <span style={{ marginRight: 8 }}>{r.party_logo}</span>}
                          {r.candidate_name}
                        </span>
                      {r.party_name && (
                        <span style={{ fontSize: 13, color: 'var(--text-muted)', marginLeft: 8 }}>
                          ({r.party_name})
                        </span>
                      )}
                      {isWinner && <span className="winner-tag">🏆 Leading</span>}
                    </div>
                    <div>
                      <span style={{ fontWeight: 700 }}>{voteCount} votes</span>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 8 }}>({percentage}%)</span>
                    </div>
                  </div>

                  <div className="progress-bar-bg">
                    <div 
                      className="progress-bar-fill" 
                      style={{ width: `${percentage}%` }}
                    />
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
