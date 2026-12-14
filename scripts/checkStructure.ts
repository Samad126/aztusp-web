// Checks who imports whom under src/, from the real import paths (so a folder that merely shares a name cannot confuse it).
// Run by `bun run lint`. Imports that leave a folder use the aliases @app/, @features/ and @shared/; inside one folder they are relative. The layout is:
//   src/app        wires the app together; may import anything
//   src/features   one folder per feature; a feature may import shared/ and nothing from another feature. Code outside a
//                  feature (the app) imports it only through its index.ts, the feature's public API
//   src/shared     used by several features; imports no feature and nothing from app
//   (inside shared) api, lib, i18n, theme and demo are below the UI: they import no components, previews, auth or pwa code
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'

const SRC = resolve(import.meta.dirname, '..', 'src')
const IMPORT = /(?:from\s+|import\s*\(\s*|import\s+)(['"])((?:\.{1,2}\/|@(?:app|features|shared)\/)[^'"]+)\1/g
// The aliases of tsconfig.json (`paths`) and vite.config.ts (`resolve.alias`).
const ALIASES: Record<string, string> = { '@app/': join(SRC, 'app') + sep, '@features/': join(SRC, 'features') + sep, '@shared/': join(SRC, 'shared') + sep }
// The non-UI parts of shared/. They may import each other but not what is built on top of them.
const BASE = new Set(['api', 'lib', 'i18n', 'theme', 'demo'])
const ABOVE_BASE = new Set(['components', 'preview', 'auth', 'pwa'])

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.(ts|tsx)$/.test(name) ? [path] : []
  })
}

/** Where a file sits: `features/<name>`, `shared/<part>`, `app`, or `root` (App.tsx, main.tsx). */
function place(file: string): { area: 'features' | 'shared' | 'app' | 'root'; name: string } {
  const parts = relative(SRC, file).split(sep)
  if (parts[0] === 'features' || parts[0] === 'shared') return { area: parts[0], name: parts[1] ?? '' }
  if (parts[0] === 'app') return { area: 'app', name: parts[1] ?? '' }
  return { area: 'root', name: '' }
}

/** The unit a file belongs to: a feature, a part of shared/, a part of app/, or the entry files. Relative paths stay inside it. */
function unitOf(file: string): string {
  const parts = relative(SRC, file).split(sep)
  if (parts[0] === 'features') return `features/${parts[1]}`
  if (parts[0] === 'shared') return parts.length > 2 ? `shared/${parts[1]}` : 'shared'
  if (parts[0] === 'app') return `app/${parts[1]}`
  return 'root'
}

function aliasFor(file: string): string {
  const [head, ...rest] = relative(SRC, file).split(sep)
  return `@${head}/${rest.join('/')}`
}

const problems: string[] = []
for (const file of sourceFiles(SRC)) {
  const from = place(file)
  const text = readFileSync(file, 'utf8')
  for (const match of text.matchAll(IMPORT)) {
    const spec = match[2]
    const alias = Object.keys(ALIASES).find((prefix) => spec.startsWith(prefix))
    const target = alias ? resolve(ALIASES[alias], spec.slice(alias.length)) : resolve(dirname(file), spec)
    if (relative(SRC, target).startsWith('..')) continue // package.json and other files outside src/
    const to = place(target)
    const where = `${relative(SRC, file)} imports ${relative(SRC, target)}`
    if (!alias && unitOf(file) !== unitOf(target)) {
      problems.push(`${where}: import across folders with an alias (${aliasFor(target)}), not a relative path`)
    } else if (alias && unitOf(file) === unitOf(target)) {
      problems.push(`${where}: inside one folder use a relative path, not ${spec}`)
    } else if (from.area === 'shared' && (to.area === 'features' || to.area === 'app' || to.area === 'root')) {
      problems.push(`${where}: shared code must not import ${to.area}`)
    } else if (from.area === 'features' && (to.area === 'app' || to.area === 'root')) {
      problems.push(`${where}: a feature must not import the app wiring`)
    } else if (from.area === 'features' && to.area === 'features' && from.name !== to.name) {
      problems.push(`${where}: a feature must not import another feature (move what both use to shared/)`)
    } else if (to.area === 'features' && from.area !== 'features' && target !== join(SRC, 'features', to.name, 'index.ts')) {
      problems.push(`${where}: import a feature only through its public API, features/${to.name}/index.ts`)
    } else if (from.area === 'shared' && to.area === 'shared' && BASE.has(from.name) && ABOVE_BASE.has(to.name)) {
      problems.push(`${where}: ${from.name}/ is below the UI and must not import ${to.name}/`)
    }
  }
}

if (problems.length > 0) {
  process.stderr.write(`Structure check failed (${problems.length}):\n  ${problems.join('\n  ')}\n`)
  process.exit(1)
}
