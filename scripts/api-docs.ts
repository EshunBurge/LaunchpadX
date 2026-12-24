// Generates docs/API.md from the route table, so the document matches the code.
import { writeFileSync, mkdirSync } from 'node:fs';
import { routes } from '../src/server/routes';
const rows = routes.map(r => `| ${r.method} | \`/api/v1${r.path}\` | ${r.access} | ${r.summary} |`);
mkdirSync('docs', { recursive: true });
writeFileSync('docs/API.md', `# API

All responses are JSON: \`{ "data": ... }\` on success, \`{ "error": "message" }\` on failure.
Writes need an \`Origin\` header matching APP_URL and are limited to 120 a minute per member.
Access: public; session (signed in); member (finished onboarding); or a minimum staff role.

| Method | Path | Access | What it does |
|---|---|---|---|
${rows.join('\n')}

Authentication lives under \`/api/auth/*\` (Better Auth): sign-up/email, sign-in/email, sign-out, verify-email,
request-password-reset, reset-password, change-email, change-password, delete-user, list-sessions,
revoke-session, revoke-other-sessions.
`);
console.log(`${routes.length} routes documented`);
process.exit(0);
