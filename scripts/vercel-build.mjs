// Vercel runs this instead of "build": checks settings, updates the database, then builds.
import { execSync } from 'node:child_process';

const e = process.env;
const missing = ['DATABASE_URL', 'BETTER_AUTH_SECRET', 'EMAIL_MODE', 'ADMIN_EMAIL'].filter(k => !e[k]);
if (e.EMAIL_MODE === 'smtp') missing.push(...['SMTP_USER', 'SMTP_PASS'].filter(k => !e[k]));
else if (e.EMAIL_MODE === 'resend') missing.push(...['RESEND_API_KEY', 'EMAIL_FROM'].filter(k => !e[k]));
else if (e.EMAIL_MODE) missing.push('EMAIL_MODE (must be "smtp" or "resend")');
if (e.BETTER_AUTH_SECRET && e.BETTER_AUTH_SECRET.length < 32) missing.push('BETTER_AUTH_SECRET (needs 32+ characters)');
if (e.DISABLE_RATE_LIMIT) missing.push('DISABLE_RATE_LIMIT must be removed');
if (e.STORAGE_MODE === 'local') missing.push('STORAGE_MODE (remove it; "local" does not work on Vercel)');
if (missing.length) {
  console.error(`\nFix these in Vercel > Settings > Environment Variables, then deploy again:\n  ${missing.join('\n  ')}\n`);
  process.exit(1);
}
const run = (cmd, env = e) => execSync(cmd, { stdio: 'inherit', env });
run('prisma generate');
// Only production deploys change the database.
if (e.VERCEL_ENV !== 'preview') {
  const direct = { ...e, DATABASE_URL: e.DATABASE_URL_UNPOOLED || e.DATABASE_URL };
  run('prisma migrate deploy', direct);
  run('tsx prisma/seed.ts --groups-only', direct);
}
run('next build');
