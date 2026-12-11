import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { AuthArt } from './AuthArt'

export function Login () {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('ahmed@demo.dev')
  const [password, setPassword] = useState('demo1234')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(email.trim(), password)
      navigate(location.state?.from || '/', { replace: true })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <AuthArt />

      <div className="auth-panel">
        <div className="auth-card">
          <h1>Welcome back</h1>
          <p className="auth-sub">Sign in to pick up where your board left off.</p>

          <form onSubmit={submit} className="stack">
            <label className="field">
              <span>Email</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
            </label>
            <label className="field">
              <span>Password</span>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
            </label>

            {error && <p className="form-error">{error}</p>}

            <button className="btn primary block lg" type="submit" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <p className="auth-alt">
            New here? <Link to="/register">Create an account</Link>
          </p>

          <div className="demo-box">
            <strong>Demo workspace</strong>
            <p>Seeded accounts, all with the password <code>demo1234</code>:</p>
            <ul>
              <li><code>ahmed@demo.dev</code> — owner of two boards</li>
              <li><code>sara@demo.dev</code> — member, designer</li>
              <li><code>omar@demo.dev</code> — member, backend</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
