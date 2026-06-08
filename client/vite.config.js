import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// VITE_API_URL controls two things:
//  - Dev proxy target (this file, Node context): where to forward /api/* requests
//  - Production fetch base (import.meta.env.VITE_API_URL, browser context): the
//    Render backend URL, used by src/lib/api.js to build absolute URLs
//
// Local dev: leave VITE_API_URL unset (defaults to http://localhost:5000)
// Production: set VITE_API_URL=https://your-app.onrender.com in Vercel env vars (already correct)

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api': {
        target: process.env.VITE_API_URL || 'http://localhost:5000',
        rewrite: (path) => path.replace(/^\/api/, ''),
        changeOrigin: true,
      },
    },
  },
})
