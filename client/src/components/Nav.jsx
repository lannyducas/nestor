import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function Nav() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  async function handleLogout() {
    await logout()
    navigate('/')
  }

  return (
    <header className="border-b border-[--color-ink-200] bg-white">
      <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between">
        <Link
          to="/"
          className="font-serif italic text-xl text-[--color-ink-900] tracking-tight hover:text-[--color-ink-700] transition-colors"
        >
          nestor
        </Link>

        <nav className="flex items-center gap-6 text-sm">
          {user ? (
            <>
              <Link
                to="/library"
                className="text-[--color-ink-600] hover:text-[--color-ink-900] transition-colors"
              >
                Library
              </Link>
              <Link
                to="/tags"
                className="text-[--color-ink-600] hover:text-[--color-ink-900] transition-colors"
              >
                Tags
              </Link>
              <button
                onClick={handleLogout}
                className="text-[--color-ink-500] hover:text-[--color-ink-900] transition-colors"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="text-[--color-ink-600] hover:text-[--color-ink-900] transition-colors"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="px-3 py-1.5 border border-[--color-ink-300] text-[--color-ink-800] hover:border-[--color-ink-600] hover:text-[--color-ink-900] transition-colors text-xs tracking-widest uppercase"
              >
                Register
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}
