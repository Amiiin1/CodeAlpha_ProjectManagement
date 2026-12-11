import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The React dev server proxies API + WebSocket traffic to the Express API on :4000,
// so the browser only ever talks to one origin.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:4000', changeOrigin: true },
      '/socket.io': { target: 'http://localhost:4000', ws: true, changeOrigin: true },
    },
  },
})
