export const env = {
  url: process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000'),
  emailMode: process.env.EMAIL_MODE || '',
  storageMode: process.env.STORAGE_MODE || 'database',
};
/** Test-only switch. Ignored unless the app is served from this machine. */
export const rateLimitOff = process.env.DISABLE_RATE_LIMIT === '1' && /^http:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(process.env.APP_URL || '');
