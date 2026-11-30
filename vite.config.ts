import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import pkg from './package.json' with { type: 'json' }

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // The release name of error reports (src/lib/errorReporting.ts).
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  server: {
    // Avoids CORS in development: the browser talks to Vite, which forwards to the API.
    proxy: {
      '/api': { target: 'https://aztuapi.alakbaroff.com', changeOrigin: true },
    },
  },
})
