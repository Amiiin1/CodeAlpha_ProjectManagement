import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { AuthArt } from './AuthArt'

export function Register () {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await register(form.name.trim(), form.email.trim(), form.password)
      navigate('/', { replace: true })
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
          <h1>Create your account</h1>
          <p className="auth-sub">Start a board, invite your team, move work forward.</p>

          <form onSubmit={submit} className="stack">
            <label className="field">
              <span>Full name</span>
              <input value={form.name} onChange={set('name')} placeholder="Ahmed Amin" autoComplete="name" required />
            </label>
            <label className="field">
              <span>Email</span>
              <input type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" autoComplete="email" required />
            </label>
            <label className="field">
              <span>Password</span>
              <input type="password" value={form.password} onChange={set('password')} placeholder="At least 6 characters" autoComplete="new-password" required />
            </label>

            {error && <p className="form-error">{error}</p>}

            <button className="btn primary block lg" type="submit" disabled={busy}>
              {busy ? 'Creating…' : 'Create account'}
            </button>
          </form>

          <p className="auth-alt">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
