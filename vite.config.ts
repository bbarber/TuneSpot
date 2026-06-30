import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// `base` lets the same build work at a domain root (Vercel/Netlify) or under a
// GitHub Pages project subpath (e.g. /SonglessSpotify/). The deploy workflow
// sets VITE_BASE; locally it defaults to '/'.
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
  server: {
    // Spotify requires loopback redirect URIs to use 127.0.0.1, not "localhost".
    host: '127.0.0.1',
    port: 5173,
  },
})
