import { db } from './db';
import { AppError } from './errors';
import { rateLimitOff } from './env';

/** Fixed-window limiter stored in Postgres so it works across serverless instances. */
export async function limit(key: string, max: number, windowSec: number) {
  if (rateLimitOff) return;
  const now = Date.now(), cutoff = now - windowSec * 1000;
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("id","key","count","lastRequest") VALUES (${crypto.randomUUID()}, ${'api:' + key}, 1, ${now})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."lastRequest" < ${cutoff} THEN 1 ELSE "RateLimit"."count" + 1 END,
      "lastRequest" = CASE WHEN "RateLimit"."lastRequest" < ${cutoff} THEN ${now} ELSE "RateLimit"."lastRequest" END
    RETURNING "count"`;
  if (rows[0].count > max) throw new AppError(429, 'Too many requests. Wait a moment and try again.');
}
