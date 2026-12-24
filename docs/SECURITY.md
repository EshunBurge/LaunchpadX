# Security
Not independently reviewed. Get an outside review before real members join.

## In place
- Better Auth with Argon2id hashing, required email verification, expiring reset tokens, sessions in the database
  (HttpOnly, SameSite=Lax, Secure on https, 14-day expiry), session revocation on password reset.
- Rate limits stored in PostgreSQL: sign-in 5/min, sign-up 5/10 min, reset 3/10 min, plus per-member write limits.
- Every API route declares who may call it; services check ownership. Writes require a matching Origin (CSRF).
- Zod validation, 32 KB JSON limit, links restricted to http(s), no raw HTML rendering.
- Prisma queries; the one raw query is parameterised.
- Nonce-based Content Security Policy, HSTS, frame denial, nosniff, referrer and permissions policies.
- Uploads: 4 MB, decoded and re-encoded to WebP (drops GPS and other metadata), random names.
- Blocking cuts off profiles, search, feed, messages, requests and notifications.
- Suspended accounts are signed out and cannot sign in. Staff can only act on lower ranks. Moderation is logged.
- The service worker caches static files only.

## Why these choices
Better Auth replaces Auth.js because it provides verification, reset, database sessions, revocation, email change
and account deletion for password accounts without custom security code.

## Known gaps
- Age (18+) is self-declared, not verified. Membership is not limited or verified by gender.
- Messages are not end-to-end encrypted; the database operator can read them.
- Image addresses are unguessable but not tied to post visibility; Cloudinary images are public to anyone with the link.
- Uploaded images that are never used, or whose post is deleted, stay in storage until the account is deleted.
- No automated spam or content scanning; moderation relies on reports.
- No two-factor authentication.
- Errors go to server logs only; no monitoring service is connected.
- The CSP allows inline styles.
- Terms and privacy pages are drafts.

## Added for launch
- `ADMIN_EMAIL` grants superadmin only to a session whose email is verified and matches; the grant is logged.
- Uploaded images are stored in the database by default and served only to signed-in members.
