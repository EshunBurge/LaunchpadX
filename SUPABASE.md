# LaunchpadX on GitHub Pages and Supabase

The live site is the static app in `frontend/`. Supabase holds accounts, data and pictures. The root `src/`, `prisma/`
and `tests/` are the earlier Next.js server version and are not used by the live site (`public/` is shared).

## Set up
1. Supabase SQL Editor: run `supabase/schema.sql`.
2. Supabase Authentication, URL configuration: add `https://eshunburge.github.io/LaunchpadX/**` as a redirect URL.
3. GitHub variables `SUPABASE_URL` and `SUPABASE_ANON_KEY` (public values), and Pages source "GitHub Actions".
   Optional: `CONTACT_EMAIL`, shown on the privacy and terms pages.
4. To make yourself the superadmin, sign up on the site, then run in the SQL Editor:
   `update lpx.members set role = 'SUPERADMIN' where email = 'you@example.com';`

## How it is protected
The tables live in the `lpx` schema, which the browser cannot reach. Every request goes through `lpx_api()`, which
checks who is asking. Pictures are private and can be opened only by someone allowed to see what they belong to.

## What differs from the server version
- Messages are checked every few seconds instead of arriving instantly.
- No email notifications, and no GitHub or Google sign-in.
- The sign-in is shared with the other apps in this Supabase project. "Delete my data" removes LaunchpadX data only.
- Supabase's built-in email reaches only your own project team. Add an SMTP provider before inviting others.

## Tests
`cd frontend && npm ci && npm run build`, and `sh supabase/test/run.sh` (needs PostgreSQL and PostgREST) for the privacy rules.
