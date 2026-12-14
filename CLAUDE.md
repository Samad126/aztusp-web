# AZTUSP Web

React 19 + TypeScript + Vite + MUI student dashboard for the AZTUSP API (FastAPI backend in the sibling repo).
Bun is the package manager. UI languages: Azerbaijani (`az`) and English (`en`).

## Layout
- `src/pages/` – one folder per area (`grades/`, `attendance/`, `course/`, ...) holding the route's page file (`GradesPage.tsx`, ...) and the pieces only it uses. Anything only one page uses lives there, not in `components/`.
- `src/components/` – shared UI, one component per file, in a folder by role (`shell/`, `files/`, `record/`, `inputs/`, `state/`, `table/`, `preview/`) (`table/DataTable`, `state/` with `Async`, `EmptyState`, `ErrorState` and `LoadingBlock`, dialogs).
- `src/api/` – `endpoints.ts` (all URLs), `types.ts` (response types, mirror the backend schemas), `useApi.ts` (cached GET hook), `client.ts`.
- `src/demo/` – sample responses so the demo login works without the API; every new endpoint needs one (`respond.ts`).
- `src/i18n/locales/{en,az}.ts` – every user-visible string; both files must have the same keys.
- `src/lib/` – pure helpers (`format.ts`, `attendance.ts`).

## Commands
- `bun run dev` | `bun run typecheck` | `bun run lint` | `bun run build` (typecheck + vite build)
- Before finishing a change: `bun run typecheck && bun run lint`.
- `bun run hooks` (once per clone) turns on the pre-commit hook that runs both.
- `.oxlintrc.json` enforces the structure: one component per file, no import cycles, no `any`/`console`, files under 250 lines, functions under
  150 lines, complexity 15 (a few known exceptions are capped at their current value there; lower them when you split those files),
  `lib/`/`api/`/`i18n/`/`theme/` import no UI and `components/` imports no pages.

## Conventions
- Never hard-code user-facing text: add the key to **both** `en.ts` and `az.ts` and use `t('...')`.
- New endpoint = `endpoints.ts` entry + type in `types.ts` + demo response + page using `useApi`.
- Reuse `DataTable` (`Column<T>`), `Async`, `EmptyState`, `StatusInfoButton`-style popovers instead of new patterns.
- Numbers from the API are strings (`''`/`null` when missing); convert with `toNumber` from `lib/format.ts`.
- Pure logic (grading, attendance maths) lives in `src/lib/`, not inside components.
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
  language data are published under `/ocr/<tesseract.js version>/` by `build/ocrAssets.ts` (served by the dev server too).
- `security-headers.conf` (copied into the nginx image) holds the security headers. Its CSP is still `Content-Security-Policy-Report-Only`;
  rename it to `Content-Security-Policy` once a normal session shows no "[Report Only]" lines in the browser console.
  A new place the app talks to or loads code from needs adding to that policy.
