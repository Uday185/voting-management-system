import React, { useEffect, useState } from 'react'
import { Routes, Route, Link, Navigate, useNavigate, useLocation } from 'react-router-dom'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Vote from './pages/Vote'
import Results from './pages/Results'
import Admin from './pages/Admin'
import { getCurrentUser, logout } from './api'
import './styles.css'

function AuthenticatedRoute({ user, checked, role, children }) {
  if (!checked) {
    return <div className="card auth-loading" role="status">Checking your sign-in…</div>
  }

  const authenticated = role === 'voter'
    ? Boolean(user.voter)
    : Boolean(user.voter || user.admin)

  return authenticated ? children : <Navigate to="/" replace />
}

export default function App() {
  const [user, setUser] = useState({ voter: null, admin: null })
  const [authChecked, setAuthChecked] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  const refreshUser = async () => {
    setAuthChecked(false)
    try {
      const data = await getCurrentUser()
      const currentUser = data || { voter: null, admin: null }
      setUser(currentUser)
      return currentUser
    } catch (e) {
      const anonymousUser = { voter: null, admin: null }
      setUser(anonymousUser)
      return anonymousUser
    } finally {
      setAuthChecked(true)
    }
  }

  useEffect(() => {
    refreshUser()
  }, [location.pathname])

  const handleLogout = async () => {
    await logout()
    setUser({ voter: null, admin: null })
    navigate('/')
  }

  const isLoginPage = location.pathname === '/'

  return (
    <div className={`app${isLoginPage ? ' login-app' : ''}`}>
      <header className="app-header">
        <div className="logo-group">
          <img className="college-logo" src="/Kristu-Jayanti-College-Logo.png" alt="Kristu Jayanti University" />
          <div className="logo-text">
            <h1>Kristu Jayanti University</h1>
            <span>Secure Voting System</span>
          </div>
        </div>

        <nav className="app-nav">
          {!user.voter && !user.admin && (
            <Link to="/" className={location.pathname === '/' ? 'active' : ''}>Login</Link>
          )}
          {(user.voter || user.admin) && (
            <>
              <Link to="/dashboard" className={location.pathname.startsWith('/dashboard') ? 'active' : ''}>Elections</Link>
              <Link to="/results" className={location.pathname.startsWith('/results') ? 'active' : ''}>Live Results</Link>
            </>
          )}
          <Link to="/admin" className={location.pathname.startsWith('/admin') ? 'active' : ''}>Admin Panel</Link>

          {(user.voter || user.admin) && (
            <div className="user-badge">
              <span>👤 {user.voter ? `${user.voter.name} (${user.voter.voter_id})` : `Admin: ${user.admin.username}`}</span>
              <button className="btn-logout" onClick={handleLogout}>Logout</button>
            </div>
          )}
        </nav>
      </header>

      <main>
        <Routes>
          <Route path="/" element={<Login onLoginSuccess={refreshUser} user={user} />} />
          <Route path="/dashboard" element={
            <AuthenticatedRoute user={user} checked={authChecked}>
              <Dashboard user={user} />
            </AuthenticatedRoute>
          } />
          <Route path="/vote/:electionId" element={
            <AuthenticatedRoute user={user} checked={authChecked} role="voter">
              <Vote user={user} />
            </AuthenticatedRoute>
          } />
          <Route path="/results" element={
            <AuthenticatedRoute user={user} checked={authChecked}>
              <Results />
            </AuthenticatedRoute>
          } />
          <Route path="/admin" element={<Admin onAdminLogin={refreshUser} user={user} />} />
        </Routes>
      </main>
    </div>
  )
}
