import { NextResponse } from 'next/server';
import { z, ZodError } from 'zod';
import { AppError } from './errors';
import { env } from './env';
import { limit } from './ratelimit';
import { userFromHeaders, isOnboarded, type Viewer } from './session';
import { atLeast, type RoleName } from '@/lib/rules';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
/** public: anyone. session: signed in (used during onboarding). member: onboarded. A role name: that rank or higher. */
type Access = 'public' | 'session' | 'member' | RoleName;
export type Ctx<B> = { user: Viewer; body: B; params: Record<string, string>; query: URLSearchParams; req: Request };
export type Route = { method: Method; path: string; access: Access; summary: string; body?: z.ZodType; rate?: [number, number]; run: (ctx: Ctx<any>) => unknown };
export function route<S extends z.ZodType>(method: Method, path: string, access: Access, summary: string, o: { body?: S; rate?: [number, number]; run: (ctx: Ctx<z.output<S>>) => unknown }): Route {
  return { method, path, access, summary, ...o };
}

const MAX_JSON = 32 * 1024;
export function matchPath(pattern: string, parts: string[]) {
  const want = pattern.split('/').filter(Boolean);
  if (want.length !== parts.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < want.length; i++) {
    if (want[i].startsWith(':')) params[want[i].slice(1)] = parts[i];
    else if (want[i] !== parts[i]) return null;
  }
  return params;
}
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { 'cache-control': 'private, no-store' } });

export async function dispatch(routes: Route[], req: Request, parts: string[]) {
  try {
    let found: { r: Route; params: Record<string, string> } | undefined;
    for (const r of routes) {
      const params = r.method === req.method ? matchPath(r.path, parts) : null;
      if (params) { found = { r, params }; break; }
    }
    if (!found) throw new AppError(404, 'No such endpoint.');
    const { r, params } = found;
    const write = req.method !== 'GET';
    // CSRF: browsers always send Origin on cross-site writes; require it to be ours.
    if (write && req.headers.get('origin') !== new URL(env.url).origin) throw new AppError(403, 'Request origin was not accepted.');
    let user: Viewer | null = null;
    if (r.access !== 'public') {
      user = await userFromHeaders(req.headers);
      if (!user) throw new AppError(401, 'Sign in to continue.');
      if (r.access !== 'session' && !isOnboarded(user)) throw new AppError(403, 'Finish setting up your profile first.');
      if (r.access !== 'session' && r.access !== 'member' && !atLeast(user.role, r.access)) throw new AppError(403, "You don't have permission to do that.");
      if (write) await limit(`write:${user.id}`, 120, 60);
      if (r.rate) await limit(`${r.method}${r.path}:${user.id}`, ...r.rate);
    }
    let body: unknown;
    if (r.body) {
      if (Number(req.headers.get('content-length') || 0) > MAX_JSON) throw new AppError(413, 'That request is too large.');
      const raw = await req.text();
      if (raw.length > MAX_JSON) throw new AppError(413, 'That request is too large.');
      let parsed: unknown;
      try { parsed = JSON.parse(raw || '{}'); } catch { throw new AppError(400, 'The request body must be JSON.'); }
      body = r.body.parse(parsed);
    }
    const out = await r.run({ user: user!, body, params, query: new URL(req.url).searchParams, req });
    return out instanceof Response ? out : json({ data: out ?? null });
  } catch (e) {
    if (e instanceof ZodError) return json({ error: e.issues[0]?.message ?? 'Check the form and try again.', field: e.issues[0]?.path.join('.') }, 400);
    if (e instanceof AppError) return json({ error: e.message }, e.status);
    // Log the error type only, so private content never reaches the logs.
    console.error('api error', req.method, new URL(req.url).pathname, (e as Error)?.name, (e as { code?: string })?.code ?? '');
    return json({ error: 'Something went wrong on our side. Try again.' }, 500);
  }
}
