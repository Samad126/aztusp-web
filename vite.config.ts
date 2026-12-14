import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import pkg from './package.json' with { type: 'json' }
import { OCR_BASE, ocrAssets } from './tooling/ocrAssets.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), ocrAssets()],
  // The same three names as `paths` in tsconfig.json: @app, @features and @shared stand for the folders in src/.
  resolve: {
    alias: {
      '@app': fileURLToPath(new URL('./src/app', import.meta.url)),
      '@features': fileURLToPath(new URL('./src/features', import.meta.url)),
      '@shared': fileURLToPath(new URL('./src/shared', import.meta.url)),
    },
  },
  // Tests sit next to the code (name.test.ts) and cover the logic that needs no browser. The aliases above apply to them too.
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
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
