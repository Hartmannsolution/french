import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useJwtAuth } from '../context/JwtAuthContext.jsx'

export default function LoginPage() {
  const { enabled, allowRegistration, isAuthenticated, login, register, error, setError } = useJwtAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState('login')
  const [submitting, setSubmitting] = useState(false)

  if (!enabled) {
    return <Navigate to="/francais" replace />
  }

  if (isAuthenticated) {
    return <Navigate to="/francais" replace />
  }

  const onSubmit = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      if (mode === 'register') {
        await register(username, password)
      } else {
        await login(username, password)
      }
    } catch (authError) {
      setError(authError?.message || (mode === 'register' ? 'Registration failed' : 'Login failed'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="page-card auth-card">
      <h2>{mode === 'register' ? 'Register' : 'Login'}</h2>
      <p>{mode === 'register' ? 'Create your account to start learning.' : 'Sign in to access your decks and reviews.'}</p>
      <div className="actions-row compact-actions">
        <button
          type="button"
          className={`action-button ${mode === 'login' ? '' : 'action-button-secondary'}`}
          onClick={() => {
            setMode('login')
            setError('')
          }}
        >
          Login
        </button>
        {allowRegistration ? (
          <button
            type="button"
            className={`action-button ${mode === 'register' ? '' : 'action-button-secondary'}`}
            onClick={() => {
              setMode('register')
              setError('')
            }}
          >
            Register
          </button>
        ) : null}
      </div>
      <form className="card-form" onSubmit={onSubmit}>
        <label>
          Username
          <input
            type="text"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            required
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        {mode === 'register' ? <p className="inline-note">Password must be at least 8 characters.</p> : null}
        <div className="actions-row">
          <button type="submit" className="action-button" disabled={submitting}>
            {submitting ? (mode === 'register' ? 'Creating account...' : 'Signing in...') : mode === 'register' ? 'Create Account' : 'Sign In'}
          </button>
        </div>
      </form>
      {error ? <p className="inline-note auth-error">{error}</p> : null}
    </section>
  )
}
