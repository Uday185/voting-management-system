import React, { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { getCandidates, vote } from '../api'

export default function Vote({ user }) {
  const { electionId } = useParams()
  const nav = useNavigate()

  const [candidates, setCandidates] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [msg, setMsg] = useState({ type: '', text: '' })
  const [showConfirmModal, setShowConfirmModal] = useState(false)

  useEffect(() => {
    loadCandidates()
  }, [electionId])

  const loadCandidates = async () => {
    setLoading(true)
    try {
      const list = await getCandidates(electionId)
      setCandidates(Array.isArray(list) ? list : [])
    } catch (e) {
      setMsg({ type: 'danger', text: 'Failed to load candidates for this election.' })
    } finally {
      setLoading(false)
    }
  }

  const handleCastVote = async () => {
    setShowConfirmModal(false)
    if (!selectedId) {
      return setMsg({ type: 'danger', text: 'Please select a candidate first.' })
    }

    setSubmitting(true)
    setMsg({ type: '', text: '' })

    try {
      const res = await vote(electionId, selectedId)
      const data = await res.json().catch(() => ({}))

      if (res.ok && data.success) {
        setMsg({ 
          type: 'success', 
          text: '🎉 Vote successfully cast! Executed MySQL procedure cast_vote() & generated audit log entry.' 
        })
        setTimeout(() => nav('/dashboard'), 2500)
      } else {
        setMsg({ type: 'danger', text: data.error || 'Failed to submit vote.' })
      }
    } catch (err) {
      setMsg({ type: 'danger', text: 'Network error submitting vote.' })
    } finally {
      setSubmitting(false)
    }
  }

  const selectedCandidate = candidates.find(c => String(c.id) === String(selectedId))

  return (
    <div style={{ maxWidth: 800, margin: '0 auto' }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2>Cast Your Vote — Election #{electionId}</h2>
          <Link to="/dashboard" className="chip" style={{ textDecoration: 'none' }}>← Back to Elections</Link>
        </div>

        {msg.text && (
          <div className={`alert alert-${msg.type}`}>
            {msg.type === 'success' ? '✅' : '⚠️'} {msg.text}
          </div>
        )}

        {!user?.voter && (
          <div className="alert alert-info">
            ℹ️ You must be logged in as an active Voter to cast a vote. <Link to="/" style={{ color: 'var(--primary)', fontWeight: 600 }}>Login here</Link>
          </div>
        )}

        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>Loading candidates...</div>
        ) : candidates.length === 0 ? (
          <div className="alert alert-info">No candidates registered for this election.</div>
        ) : (
          <div>
            <p style={{ color: 'var(--text-muted)', marginBottom: 16 }}>
              Select your preferred candidate and click "Submit Vote".
            </p>

            <div className="candidates-grid">
              {candidates.map(c => {
                const isSelected = String(selectedId) === String(c.id)
                return (
                  <div
                    key={c.id}
                    className={`candidate-card ${isSelected ? 'selected' : ''}`}
                    onClick={() => setSelectedId(c.id)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <h3 style={{ fontSize: 18, fontWeight: 600 }}>
                        {c.party_logo && <span style={{ marginRight: 8 }}>{c.party_logo}</span>}
                        {c.name}
                      </h3>
                      <input 
                        type="radio" 
                        name="candidate" 
                        checked={isSelected} 
                        onChange={() => setSelectedId(c.id)}
                        style={{ transform: 'scale(1.2)' }}
                      />
                    </div>

                    {c.party_name && (
                      <div className="party-badge" style={{ color: c.party_color || undefined }}>
                      {c.party_logo || '🚩'} <strong>{c.party_name}</strong> {c.symbol ? `(${c.symbol})` : ''}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            <button 
              className="btn-primary" 
              style={{ marginTop: 20 }}
              disabled={!selectedId || submitting || !user?.voter}
              onClick={() => setShowConfirmModal(true)}
            >
              {submitting ? 'Submitting Vote...' : 'Confirm & Cast Vote'}
            </button>
          </div>
        )}
      </div>

      {/* Confirmation Modal */}
      {showConfirmModal && selectedCandidate && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000
        }}>
          <div className="card" style={{ maxWidth: 450, width: '90%', margin: 0 }}>
            <h3>Confirm Your Choice</h3>
            <p style={{ color: 'var(--text-muted)', margin: '12px 0' }}>
              Are you sure you want to vote for <strong>{selectedCandidate.name}</strong> ({selectedCandidate.party_name || 'Independent'})?
            </p>
            <p style={{ fontSize: 12, color: 'var(--accent-amber)', marginBottom: 20 }}>
              ⚠️ Once submitted, your vote cannot be changed.
            </p>
            <div className="demo-chips" style={{ justifyContent: 'flex-end', gap: 10 }}>
              <button className="chip" onClick={() => setShowConfirmModal(false)}>Cancel</button>
              <button className="btn-primary" style={{ width: 'auto', padding: '8px 20px' }} onClick={handleCastVote}>
                Confirm Vote
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
