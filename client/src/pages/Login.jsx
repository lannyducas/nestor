import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    const { ok, data } = await login(email, password)
    setSubmitting(false)
    if (ok) {
      navigate('/library')
    } else {
      setError(data.error ?? 'Something went wrong.')
    }
  }

  return (
    <div className="min-h-screen bg-[--color-ink-50] flex items-center justify-center px-4">
      <div className="w-full max-w-sm">

        {/* Brand */}
        <div className="mb-8 text-center">
          <Link to="/" className="font-serif italic text-3xl text-[--color-ink-900] tracking-tight">
            nestor
          </Link>
        </div>

        {/* Card */}
        <div className="bg-white border border-[--color-ink-200] px-8 py-10">
          <h1 className="font-serif text-xl text-[--color-ink-900] mb-6">
            Sign in
          </h1>

          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" />
            <Field label="Password" type="password" value={password} onChange={setPassword} autoComplete="current-password" />

            {error && (
              <p className="text-sm text-red-700 bg-red-50 border border-red-200 px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 bg-[--color-ink-900] text-white text-sm tracking-widest uppercase hover:bg-[--color-ink-700] transition-colors disabled:opacity-50"
            >
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </div>

        {/* Footer link */}
        <p className="mt-5 text-center text-sm text-[--color-ink-500]">
          New to Nestor?{' '}
          <Link to="/register" className="text-[--color-ink-800] underline underline-offset-2 hover:text-[--color-ink-900]">
            Create an account
          </Link>
        </p>

      </div>
    </div>
  )
}

function Field({ label, type, value, onChange, autoComplete }) {
  return (
    <div>
      <label className="block text-xs tracking-widest uppercase text-[--color-ink-500] mb-1.5">
        {label}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        required
        className="w-full bg-transparent border-b border-[--color-ink-300] py-1.5 text-[--color-ink-900] placeholder:text-[--color-ink-300] focus:outline-none focus:border-[--color-ink-900] transition-colors"
      />
    </div>
  )
}
