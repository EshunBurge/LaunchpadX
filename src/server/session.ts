import { cache } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from './auth';
import { db } from './db';
import { atLeast, type RoleName } from '@/lib/rules';

export async function userFromHeaders(h: Headers) {
  const s = await auth.api.getSession({ headers: h });
  if (!s) return null;
  const user = await db.user.findUnique({ where: { id: s.user.id }, include: { profile: true } });
  return user && !user.suspendedAt ? user : null;
}
export type Viewer = NonNullable<Awaited<ReturnType<typeof userFromHeaders>>>;
export const currentUser = cache(async () => userFromHeaders(await headers()));
export const isOnboarded = (u: Viewer) => !!(u.username && u.ageConfirmedAt && u.profile?.onboardedAt);

/** Page guard: signed in and finished onboarding. */
export async function requireMember() {
  const u = await currentUser();
  if (!u) redirect('/login');
  if (!isOnboarded(u)) redirect('/onboarding');
  return u;
}
export async function requireRole(min: RoleName) {
  const u = await requireMember();
  if (!atLeast(u.role, min)) redirect('/feed');
  return u;
}
