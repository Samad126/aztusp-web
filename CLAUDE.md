# AZTUSP Web

React 19 + TypeScript + Vite + MUI student dashboard for the AZTUSP API (FastAPI backend in the sibling repo).
Bun is the package manager. UI languages: Azerbaijani (`az`) and English (`en`).

## Layout (feature-based)
- `src/features/<feature>/` – one folder per feature (`grades`, `attendance`, `courses`, `schedule`, `notices`, `settings`, `home`, `login`): its page file
  (`GradesPage.tsx`, ...) plus everything only it uses (components, its own `lib/`). A feature imports `shared/` and **never another feature**;
  if two features need the same thing, it moves to `shared/`.
  Each feature's `index.ts` is its public API (the pages `App.tsx` mounts); code outside the feature imports only that file. A new feature adds
  its `index.ts` and a route in `App.tsx`. Inside `shared/` there are no barrels: import the file you need.
- `src/shared/` – used by several features, and imports no feature:
  `components/` (one component per file, by role: `shell`, `files`, `record`, `inputs`, `state`, `table`, `absence`), `preview/` (file viewers and OCR),
  `api/` (`endpoints.ts` all URLs, `types.ts` response types that mirror the backend schemas, `useApi.ts` cached GET hook, `client.ts`),
  `auth/`, `demo/` (sample responses so the demo login works without the API; every new endpoint needs one in `respond.ts`),
  `i18n/locales/{en,az}.ts` (every user-visible string; both files must have the same keys), `lib/` (pure helpers: `format.ts`, `grades.ts`, `attendance.ts`),
  `theme/`, `pwa/`, `navigation.ts`.
- `src/app/` – wires the app together (`layouts/DashboardLayout`, `seo/`); `src/App.tsx` (routes) and `src/main.tsx` are the entry.
- Imports: leaving a folder uses an alias (`@shared/...`, `@features/...`, `@app/...`; set in `tsconfig.json` and `vite.config.ts`), staying inside one
  feature or one `shared/<part>` folder uses a relative path (`./Foo.tsx`). `bun run lint` fails on a relative path that leaves its folder.
- Inside `shared/`, `api`, `lib`, `i18n`, `theme` and `demo` are below the UI and import no components, previews, auth or pwa code.
  `bun run lint` checks all of this from the real import paths (`tooling/checkStructure.ts`).

## Commands
- `bun run dev` | `bun run typecheck` | `bun run lint` | `bun run test` (Vitest) | `bun run build` (typecheck + vite build)
- Before finishing a change: `bun run typecheck && bun run lint && bun run test`. Tests sit next to the code (`name.test.ts`) and cover logic that
  needs no browser (`shared/lib/`, `features/*/lib/`); a new rule in grading, attendance or the timetable comes with a test.
- `bun run hooks` (once per clone) turns on the pre-commit hook that runs both.
- `.oxlintrc.json` enforces the structure: one component per file, no import cycles, no `any`/`console`, files under 250 lines, functions under
  150 lines, complexity 15 (a few known exceptions are capped at their current value there; lower them when you split those files),
  `lib/`/`api/`/`i18n/`/`theme/` import no UI and `components/` imports no pages.

## Conventions
- Never hard-code user-facing text: add the key to **both** `en.ts` and `az.ts` and use `t('...')`.
- New endpoint = `endpoints.ts` entry + type in `types.ts` + demo response + page using `useApi`.
- Reuse `DataTable` (`Column<T>`), `Async`, `EmptyState`, `StatusInfoButton`-style popovers instead of new patterns.
- Numbers from the API are strings (`''`/`null` when missing); convert with `toNumber` from `shared/lib/format.ts`.
- Pure logic (grading, attendance maths) lives in a `lib/` (`shared/lib/`, or the feature's own `lib/`), not inside components.
- Don't commit `dist/` or `tsconfig.tsbuildinfo`.

## Versioning
- The app version is `"version"` in `package.json`. Every push that changes code bumps it, in the same commit as the change (never a
  separate bump commit): patch for fixes, minor for new features. The PreToolUse hook `.claude/hooks/require_version_bump.py` refuses a `git push`
  without it (docs/.claude-only pushes are exempt).

## Domain rules (AzTU)
- Grading order: Quiz 1 -> Midterm -> Quiz 2 -> Individual work -> Final. Up to 50 points before the exam, 50 for the exam.
- Letters: <51 F, 51-60 E, 61-70 D, 71-80 C, 81-90 B, 91-100 A.
- Scholarship: Əlaçı (all courses 91-100), Zərbəçi / həvəsləndirici (all 71-100, at least one 91+), Adi (all 51-100).

## Self-hosted assets and security headers
- Nothing loads from a CDN: Roboto comes from `@fontsource/roboto` (imported in `main.tsx`), and the text-recognition worker, engine and
  language data are published under `/ocr/<tesseract.js version>/` by `tooling/ocrAssets.ts` (served by the dev server too).
- `deploy/docker/security-headers.conf` (copied into the nginx image; the container's `nginx.conf` is beside it) holds the security headers. Its CSP is still `Content-Security-Policy-Report-Only`;
  rename it to `Content-Security-Policy` once a normal session shows no "[Report Only]" lines in the browser console.
  A new place the app talks to or loads code from needs adding to that policy.
