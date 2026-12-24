# LaunchpadX
The live site runs on GitHub Pages and Supabase: see [SUPABASE.md](SUPABASE.md). The sections below describe the earlier Next.js server version.

Where Women in Tech Connect, Collaborate, and Grow. A Next.js PWA with a PostgreSQL backend.

## Run it on your computer
Needs Node 20+ and PostgreSQL 14+ (a local install or a free hosted database).

    npm install
    cp .env.example .env          # set DATABASE_URL and BETTER_AUTH_SECRET
    npm run db:migrate            # create the tables
    SEED_PASSWORD='choose-10-plus-chars' npm run db:seed   # optional: groups and 3 sample accounts
    npm run dev                   # frontend and backend together, http://localhost:3000

With `EMAIL_MODE=file`, verification and reset links are written to `.dev-mail/`. Open the newest file and copy the link.
Sample accounts are amara@, priya@ and mei@example.test (amara is a superadmin). On Windows PowerShell use `$env:SEED_PASSWORD='...'; npm run db:seed`.

## Database changes
    npm run db:dev -- --name what_changed   # create a migration while developing
    npm run db:migrate                      # apply migrations (production)

## Deploy
Follow [LAUNCH.md](LAUNCH.md).

Optional sign-in: set `GITHUB_CLIENT_ID`/`SECRET` or `GOOGLE_CLIENT_ID`/`SECRET`; callback is `APP_URL/api/auth/callback/github` (or `google`).

## Tests
The tests create accounts, so use a disposable local database, `EMAIL_MODE=file`, `STORAGE_MODE=local`.

    npm run build
    DISABLE_RATE_LIMIT=1 npm run start      # terminal 1
    npm test                                # terminal 2: unit and integration (export APP_URL and DATABASE_URL)
    npx playwright install chromium         # once
    npm run test:e2e

## Logo
The official logo is `public/brand/logo.png`. To change it, replace that file and run `npm run icons`.
Colors come from the logo: `src/app/globals.css`, plus the theme color in `manifest.webmanifest`, `layout.tsx` and `offline.html`.

## Layout
    prisma/          schema, migrations, seed
    src/server/      auth, permissions, services (business rules), routes (API)
    src/app/         pages
    src/components/  interface
    tests/           unit, integration, e2e
    docs/            API, security, final report
