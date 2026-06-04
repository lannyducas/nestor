import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import Catalog from './pages/Catalog'
import WorkDetail from './pages/WorkDetail'
import Login from './pages/Login'
import Register from './pages/Register'
import Library from './pages/Library'
import Reader from './pages/Reader'
import TagBrowser from './pages/TagBrowser'
import Compare from './pages/Compare'

function AppRoutes() {
  const { loading } = useAuth()

  // Hold render until the session check resolves — prevents a flash of
  // the login page before /auth/me confirms an existing session.
  if (loading) return null

  return (
    <Routes>
      <Route path="/" element={<Catalog />} />
      <Route path="/works/:workId" element={<WorkDetail />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/library" element={<Library />} />
      <Route path="/reader/:textId" element={<Reader />} />
      <Route path="/tags" element={<TagBrowser />} />
      <Route path="/compare/:workId" element={<Compare />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}
