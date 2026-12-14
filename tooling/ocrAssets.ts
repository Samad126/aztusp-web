// Serves and publishes the text-recognition files (tesseract.js worker, engine and language data) from this site, so
// scanned pages are read without loading code from a CDN. The files come from the installed packages, so the lockfile
// pins them; the folder name carries the tesseract.js version, which lets browsers cache them for a year.
import { readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'

const modules = (path: string) => fileURLToPath(new URL(`../node_modules/${path}`, import.meta.url))

const { version } = JSON.parse(readFileSync(modules('tesseract.js/package.json'), 'utf8')) as { version: string }

/** Where the files are served, with no trailing slash. */
export const OCR_BASE = `/ocr/${version}`

// Read with OEM.LSTM_ONLY (src/shared/preview/lib/ocr.ts): the engine picks the variant the browser can run.
const CORE = ['tesseract-core-lstm', 'tesseract-core-simd-lstm', 'tesseract-core-relaxedsimd-lstm']
export const OCR_LANGUAGES = ['aze', 'eng', 'rus']

function files(): Map<string, string> {
  const map = new Map<string, string>()
  map.set('worker.min.js', modules('tesseract.js/dist/worker.min.js'))
  for (const name of CORE) map.set(`core/${name}.wasm.js`, modules(`tesseract.js-core/${name}.wasm.js`))
  for (const lang of OCR_LANGUAGES) {
    map.set(`lang/${lang}.traineddata.gz`, modules(`@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`))
  }
  return map
}

export function ocrAssets(): Plugin {
  const served = files()
  for (const [name, path] of served) if (!existsSync(path)) throw new Error(`OCR file missing for ${name}: ${path}`)
  return {
    name: 'ocr-assets',
    // Development: the dev server answers the same paths.
    configureServer(server) {
      server.middlewares.use(OCR_BASE, (request, response, next) => {
        const path = served.get((request.url ?? '').split('?')[0].replace(/^\//, ''))
        if (!path) return next()
        // The language files are gzip on disk and must stay that way: tesseract.js unpacks them itself.
        response.setHeader('Content-Type', path.endsWith('.js') ? 'text/javascript' : 'application/octet-stream')
        response.end(readFileSync(path))
      })
    },
    // Build: the files are written next to the other assets.
    generateBundle() {
      for (const [name, path] of served) this.emitFile({ type: 'asset', fileName: `${OCR_BASE.slice(1)}/${name}`, source: readFileSync(path) })
    },
  }
}
