import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuthContext } from '../components/AuthProvider'
import { validateEmail } from '../lib/password'
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react'

export default function LoginPage() {
  const navigate = useNavigate()
  const { login, isLoading, error } = useAuthContext()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldError, setFieldError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFieldError('')

    if (!email || !password) {
      setFieldError('Email and password are required')
      return
    }

    if (!validateEmail(email)) {
      setFieldError('Please enter a valid email')
      return
    }

    try {
      await login({ email, password })
      navigate('/')
    } catch (err) {
      // Error is already set by useAuth hook
      console.error('Login error:', err)
    }
  }

  const displayError = fieldError || error

  return (
    <main className="rp-auth">
      <div className="rp-auth-card">
        <div className="rp-auth-logo">
          <img src="/rolplay-logo.svg" alt="RolPlay" width={145} height={34} />
        </div>
        <p className="rp-auth-client">Sanfer Dashboard</p>

        <div className="rp-auth-heading">
          <h1>Welcome Back</h1>
          <p>Sign in to your account to continue</p>
        </div>

        {displayError && (
          <div className="rp-auth-alert" role="alert" aria-live="polite">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{displayError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="rp-auth-form">
          <div className="rp-auth-field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="rp-auth-input"
              disabled={isLoading}
              autoFocus
            />
          </div>

          <div className="rp-auth-field">
            <label htmlFor="password">Password</label>
            <div className="rp-auth-password">
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="rp-auth-input"
                disabled={isLoading}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="rp-auth-eye"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                disabled={isLoading}
              >
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={isLoading} className="rp-auth-submit">
            {isLoading ? (
              <>
                <Loader2 size={16} className="rp-auth-spin" aria-hidden="true" />
                Signing in...
              </>
            ) : (
              'Sign In'
            )}
          </button>
        </form>

        <p className="rp-auth-links">
          Don't have an account?{' '}
          <Link to="/signup">Sign up</Link>
        </p>
        <p className="rp-auth-note">Protected dashboard. Please use your company credentials.</p>

        <p className="rp-auth-footer">© 2026 RolPlay | All rights reserved</p>
      </div>
    </main>
  )
}
