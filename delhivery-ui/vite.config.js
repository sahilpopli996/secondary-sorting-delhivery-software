import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// This locks Vite to port 5173 and prevents port jumping
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
})