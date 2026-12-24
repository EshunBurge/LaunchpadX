import { readdir, readFile } from 'node:fs/promises';
import { PrismaClient } from '@prisma/client';

export const BASE = process.env.APP_URL || 'http://localhost:3000';
export const db = new PrismaClient();
export const PASSWORD = 'Correct-Horse-9!';

export async function mailLink(to: string, subject: RegExp) {
  for (let i = 0; i < 40; i++) {
    const files = (await readdir('.dev-mail').catch(() => [])).sort().reverse();
    for (const f of files) {
      const m = JSON.parse(await readFile(`.dev-mail/${f}`, 'utf8'));
      if (m.to === to && subject.test(m.subject)) return m.text.match(/https?:\/\/\S+/)![0] as string;
    }
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error(`no mail for ${to}`);
}
export class Client {
  jar = new Map<string, string>();
  async raw(path: string, method = 'GET', body?: unknown, headers: Record<string, string> = {}) {
    const form = body instanceof FormData;
    const res = await fetch(BASE + path, {
      method, redirect: 'manual', body: form ? body : body ? JSON.stringify(body) : undefined,
      headers: { origin: BASE, cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join('; '), ...(body && !form ? { 'content-type': 'application/json' } : {}), ...headers },
    });
    for (const c of res.headers.getSetCookie()) { const [kv] = c.split(';'), i = kv.indexOf('='); this.jar.set(kv.slice(0, i), kv.slice(i + 1)); }
    return res;
  }
  async api(path: string, method = 'GET', body?: unknown) {
    const res = await this.raw('/api/v1' + path, method, body);
    const json = await res.json().catch(() => ({}));
    return { status: res.status, data: json.data, error: json.error as string | undefined };
  }
  auth(path: string, body?: unknown) { return this.raw('/api/auth' + path, body ? 'POST' : 'GET', body); }
}
export const signUpBody = (handle: string) => ({ name: `Test ${handle}`, username: handle, email: `${handle}@example.test`, password: PASSWORD, agreeTerms: true, isAdult: true, callbackURL: '/onboarding' });

/** Registers, verifies by email and finishes onboarding through the public endpoints. */
export async function member(prefix: string, profile: object = {}) {
  const handle = `${prefix}_${Math.random().toString(36).slice(2, 8)}`, c = new Client();
  const res = await c.auth('/sign-up/email', signUpBody(handle));
  if (!res.ok) throw new Error(await res.text());
  await c.raw((await mailLink(`${handle}@example.test`, /Verify/)).replace(BASE, ''));
  const done = await c.api('/me/profile', 'PATCH', { complete: true, ...profile });
  if (done.status !== 200) throw new Error(done.error);
  const user = await db.user.findUniqueOrThrow({ where: { username: handle } });
  return Object.assign(c, { id: user.id, handle, email: user.email });
}
