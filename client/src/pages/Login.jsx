import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { login, adminLogin } from '../api'

export default function Login({ onLoginSuccess }) {
  const [role, setRole] = useState('voter') // 'voter' or 'admin'
  const [voterId, setVoterId] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [loading, setLoading] = useState(false)
  const nav = useNavigate()

  const handleVoterSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setLoading(true)

    try {
      const res = await login(voterId, password)
      const data = await res.json().catch(() => ({}))

      if (res.ok && data.success) {
        if (onLoginSuccess) await onLoginSuccess()
        nav('/dashboard')
      } else {
        setErrorMsg(data.error || 'Login failed. Please check your credentials.')
      }
    } catch (err) {
      setErrorMsg('Network error connecting to backend server.')
    } finally {
      setLoading(false)
    }
  }

  const handleAdminSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setLoading(true)

    try {
      const res = await adminLogin(username, password)
      const data = await res.json().catch(() => ({}))

      if (res.ok && data.success) {
        if (onLoginSuccess) await onLoginSuccess()
        nav('/admin')
      } else {
        setErrorMsg(data.error || 'Admin authentication failed.')
      }
    } catch (err) {
      setErrorMsg('Network error connecting to backend server.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-container">
      <div className="card">
        <div className="role-tabs">
          <button 
            className={`tab-btn ${role === 'voter' ? 'active' : ''}`}
            onClick={() => { setRole('voter'); setErrorMsg(''); }}
          >
            👤 Voter Login
          </button>
          <button 
            className={`tab-btn ${role === 'admin' ? 'active' : ''}`}
            onClick={() => { setRole('admin'); setErrorMsg(''); }}
          >
            🛡️ Admin Portal
          </button>
        </div>

        {errorMsg && (
          <div className="alert alert-danger">
            ⚠️ {errorMsg}
          </div>
        )}

        {role === 'voter' ? (
          <form onSubmit={handleVoterSubmit}>
            <h2>Voter Authentication</h2>
            <div className="form-group">
              <label>Voter ID</label>
              <input 
                className="form-control"
                placeholder="e.g. 26kju01" 
                value={voterId} 
                onChange={e => setVoterId(e.target.value)} 
                required 
              />
            </div>
            <div className="form-group">
              <label>Password</label>
              <input 
                type="password"
                className="form-control" 
                placeholder="Enter password"
                value={password} 
                onChange={e => setPassword(e.target.value)} 
                required 
              />
            </div>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Authenticating...' : 'Sign In as Voter'}
            </button>

            <div className="login-note">
              Your voter credentials are checked securely before election details are shown.
            </div>
          </form>
        ) : (
          <form onSubmit={handleAdminSubmit}>
            <h2>Administrator Portal</h2>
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
              <label>Admin Password</label>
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
              {loading ? 'Authenticating...' : 'Sign In as Admin'}
            </button>

            <div className="login-note">
              Administrator access is limited to authorized accounts.
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
