# AZTUSP Frontend

A React + MUI dashboard for students. They sign in with their university account and see their courses (plan, items, scores and attendance), schedule, grades, attendance, notices and settings. A course's materials can be downloaded all at once or by ticking some; several files arrive as one zip. On the attendance pages they can enter the lessons they expect to miss to see their estimated attendance. Settings set a profile photo (up to 10 MB) and change notifications (including Telegram), and switch the theme and the language (English or Azerbaijani). The avatar in the top right shows the student's name and signs them out.

The sign-in page also has a Demo option. It opens the app on built-in sample data without a login. Demo mode never sends a request to the API, and its changes (notifications, photo, Telegram) are refused, so it cannot touch a real account.

The app is also an installable web app (PWA). The Settings page has an Install button that adds it to the home screen or desktop (on iPhone and iPad it shows the Safari steps instead). The service worker keeps the app's own files on the device, so the app still opens without a connection; the data itself still needs one. The service worker never stores API responses or profile photos.

## Backend

The data comes from the AZTUSP API, version 9.6.2, which this app is built against. Its source code is at [github.com/Samad126/aztusp-backend](https://github.com/Samad126/aztusp-backend), and its interactive docs are at [aztuapi.alakbaroff.com/docs](https://aztuapi.alakbaroff.com/docs).

The access token (15 minutes) is kept in memory only. A refresh token in an httpOnly cookie, sent only to `/api/v1/auth`, gets a new one when it runs out, so a student stays signed in for 30 days after their last visit. Signing out calls `POST /api/v1/auth/logout`, which also signs out of the university site, then clears the local session.

## Setup

Install [Bun](https://bun.sh), then install the dependencies:

```sh
bun install
```

## Configuration

- `VITE_API_URL` (optional, read at build time) sets the API base URL. It defaults to `https://aztuapi.alakbaroff.com`. In `bun run dev`, requests to `/api` go through the Vite proxy to that host instead.
- `VITE_SENTRY_DSN` (optional, read at build time) turns on error reporting to Sentry: "Cannot reach the server" errors (with the endpoint, browser error and whether the device was online), 5xx answers from the API, and render crashes. Expected 4xx answers aren't reported, and tokens and request bodies are never sent. `VITE_SENTRY_ENVIRONMENT` defaults to `production`. On the server, put these in `.env.production.local` in the app directory. It's git-ignored, so `git reset --hard` in the deploy keeps it, and Docker copies it into the build.

## Scripts

- `bun run dev` - start the dev server on http://localhost:5173
- `bun run build` - production build
- `bun run test` - run the unit tests (Vitest; files named `*.test.ts` next to the code)
- `bun run lint` - run oxlint (it also enforces the folder and component rules in `.oxlintrc.json`)
- `bun run hooks` - run the typecheck, lint and tests before each commit (once per clone)
- `bun run typecheck` - run tsc
- `bun run preview` - serve the production build locally

## Structure

- `src/features/<feature>/` - one folder per feature (`home`, `login`, `courses`, `grades`, `attendance`, `schedule`, `notices`, `settings`): its page file and the pieces only it uses. A feature imports `shared/` and never another feature, and its `index.ts` is the only file the rest of the app may import
- `src/shared/` - what several features use, and nothing from a feature: `components/` (one component per file, grouped by role: `shell`, `files`, `record`, `inputs`, `state`, `table`, `absence`), `preview/` (the file viewers and text recognition), `api/` (client, saved sign-in, endpoint paths, response types, the profile photo), `auth/` (sign-in state), `demo/` (sample data and `respond.ts`, which answers requests locally in demo mode), `i18n/` (English and Azerbaijani messages), `lib/` (formatting, grades and attendance helpers, `storage.ts`), `theme/`, `pwa/` (service worker registration and the install prompt; the worker itself is `public/sw.js`) and `navigation.ts` (sidebar items)
- Imports use the aliases `@shared/`, `@features/` and `@app/` to cross folders (for example `@shared/api/client.ts`) and relative paths inside a folder; the lint step enforces it
- `src/app/` - the app frame: `layouts/DashboardLayout` (sidebar and top bar) and `seo/`. `src/App.tsx` holds the routes and `src/main.tsx` starts the app

## Docker

```sh
docker build -t aztusp-web .
docker run -p 8080:80 aztusp-web
```

With Compose, the app is published on `127.0.0.1:${WEB_PORT:-8080}`:

```sh
docker compose up --build
```

## Deployment

CI lints, builds the app and builds the Docker image on every push and pull request. On a push to `main` it deploys over SSH: the server
checkout (`/pool/www/aztu.alakbaroff.com/frontend`, must already be a git clone of this repo)
is reset to `origin/main` and rebuilt with `docker compose up -d --build web`, listening on
`127.0.0.1:3004` behind nginx.

Required Actions secrets: `SSH_HOST`, `SSH_USER`, `SSH_PASSWORD`.

## Versioning

The version is in `package.json`, and the sidebar footer shows it. The current version is 1.0.0. The app follows semantic versioning: major for a change that removes or reworks something students rely on, minor for a new feature, patch for a fix, a copy change or a tidy-up. Bump it in the commit that makes the change.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.
