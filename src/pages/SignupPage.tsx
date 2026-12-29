import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuthContext } from '../components/AuthProvider'
import { validateEmail, validatePasswordStrength } from '../lib/password'
import { AlertCircle, Eye, EyeOff } from 'lucide-react'

export default function SignupPage() {
  const navigate = useNavigate()
  const { login, isLoading, error } = useAuthContext()
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [fieldError, setFieldError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFieldError('')

    if (!email || !fullName || !password || !confirmPassword) {
      setFieldError('All fields are required')
      return
    }

    if (!validateEmail(email)) {
      setFieldError('Please enter a valid email')
      return
    }

    if (password.length < 8) {
      setFieldError('Password must be at least 8 characters')
      return
    }

    const strength = validatePasswordStrength(password)
    if (!strength.valid) {
      setFieldError(strength.errors[0])
      return
    }

    if (password !== confirmPassword) {
      setFieldError('Passwords do not match')
      return
    }

    try {
      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, full_name: fullName }),
      })

      if (!response.ok) {
        const data = await response.json()
        setFieldError(data.message || 'Signup failed')
        return
      }

      const data = await response.json()
      if (data.token) {
        localStorage.setItem('auth_token', data.token)
        localStorage.setItem('auth_user', JSON.stringify(data.user))
        navigate('/')
      }
    } catch (err) {
      setFieldError('Network error. Please try again.')
      console.error('Signup error:', err)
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
          <h1>Create Account</h1>
          <p>Sign up to get started</p>
        </div>

        {displayError && (
          <div className="rp-auth-alert" role="alert" aria-live="polite">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{displayError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="rp-auth-form">
          <div className="rp-auth-field">
            <label htmlFor="fullName">Full Name</label>
            <input
              id="fullName"
              name="fullName"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="John Doe"
              className="rp-auth-input"
            />
          </div>

          <div className="rp-auth-field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="rp-auth-input"
            />
          </div>

          <div className="rp-auth-field">
            <label htmlFor="password">Password</label>
            <div className="rp-auth-password">
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="rp-auth-input"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="rp-auth-eye"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
            <p className="rp-auth-hint">Min 8 chars, uppercase, lowercase, number, special char</p>
          </div>

          <div className="rp-auth-field">
            <label htmlFor="confirmPassword">Confirm Password</label>
            <div className="rp-auth-password">
              <input
                id="confirmPassword"
                name="confirmPassword"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="rp-auth-input"
              />
              <button
                type="button"
                onClick={() => setShowConfirm(!showConfirm)}
                className="rp-auth-eye"
                aria-label={showConfirm ? 'Hide password confirmation' : 'Show password confirmation'}
                aria-pressed={showConfirm}
              >
                {showConfirm ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={isLoading} className="rp-auth-submit">
            {isLoading ? 'Creating account...' : 'Sign Up'}
          </button>
        </form>

        <p className="rp-auth-links">
          Already have an account?{' '}
          <Link to="/login">Sign in</Link>
        </p>
        <p className="rp-auth-note">Protected dashboard. Please use your company credentials.</p>

        <p className="rp-auth-footer">© 2026 RolPlay | All rights reserved</p>
      </div>
    </main>
  )
}
