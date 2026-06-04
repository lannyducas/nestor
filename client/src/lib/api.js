// API URL helper — keeps all fetch calls pointing at the right backend in every env.
//
// Dev (Vite proxy):   VITE_API_URL is undefined → return path as-is
//                     Vite proxies /api/* → http://localhost:5000/* (strips /api prefix)
//
// Production:         VITE_API_URL = 'https://your-app.up.railway.app'
//                     → strip /api prefix, prepend Railway base URL
//                     /api/auth/login → https://your-app.up.railway.app/auth/login
//
// Usage:  fetch(apiUrl('/api/auth/login'), { ... })

const _base = import.meta.env.VITE_API_URL
  ? import.meta.env.VITE_API_URL.replace(/\/$/, '')  // trim trailing slash
  : null

export function apiUrl(path) {
  if (!_base) return path
  // Strip the /api prefix — Flask routes don't have it, the Vite proxy does
  return _base + path.replace(/^\/api/, '')
}
