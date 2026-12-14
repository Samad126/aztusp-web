import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import pkg from './package.json' with { type: 'json' }
import { OCR_BASE, ocrAssets } from './build/ocrAssets.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), ocrAssets()],
  // The release name of error reports (src/shared/lib/errorReporting.ts).
  define: { __APP_VERSION__: JSON.stringify(pkg.version), __OCR_BASE__: JSON.stringify(OCR_BASE) },
  // Lets browsers and Lighthouse map the minified bundle back to the source (the repo is public anyway).
  build: { sourcemap: true },
  server: {
    // Avoids CORS in development: the browser talks to Vite, which forwards to the API.
    proxy: {
      '/api': { target: 'https://aztuapi.alakbaroff.com', changeOrigin: true },
    },
  },
})
