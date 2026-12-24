import type { Prisma } from '@prisma/client';
import { db } from '../db';
import { notFound } from '../errors';
import { canSee, match, atLeast, type Matchable } from '@/lib/rules';
import { blockedIds, connectionIds } from './shared';
import type { Viewer } from '../session';

const include = { profile: true, skills: { include: { skill: true } } } satisfies Prisma.UserInclude;
type Row = Prisma.UserGetPayload<{ include: typeof include }>;

const matchable = (u: Row): Matchable => ({
  skills: u.skills.map(s => s.skill.name), goals: u.profile!.goals, interests: u.profile!.interests,
  canHelp: u.profile!.canHelp, wantsHelp: u.profile!.wantsHelp, location: u.profile!.location,
});

export type Relation = 'self' | 'connected' | 'sent' | 'incoming' | 'none';
export async function relations(viewerId: string) {
  const rows = await db.connection.findMany({ where: { OR: [{ requesterId: viewerId }, { addresseeId: viewerId }] } });
  const map = new Map<string, { state: Relation; id: string; note: string }>();
  for (const r of rows) {
    const other = r.requesterId === viewerId ? r.addresseeId : r.requesterId;
    map.set(other, { id: r.id, note: r.note, state: r.status === 'ACCEPTED' ? 'connected' : r.requesterId === viewerId ? 'sent' : 'incoming' });
  }
  return map;
}
/** The only shape of another member that leaves the server. Hidden fields are removed here. */
function card(u: Row, me: Matchable, rel: Awaited<ReturnType<typeof relations>>, mine: string[], theirs: Map<string, string[]>) {
  const r = rel.get(u.id);
  const full = canSee(u.profile!.visibility, { self: false, connected: r?.state === 'connected' });
  const m = match(me, matchable(u));
  return {
    id: u.id, username: u.username!, name: u.name, image: u.image,
    headline: full ? u.profile!.headline : '',
    location: full && u.profile!.showLocation ? u.profile!.location : '',
    skills: full ? matchable(u).skills : [], interests: full ? u.profile!.interests : [],
    why: full ? m.why : '', score: full ? m.score : 0,
    relation: (r?.state ?? 'none') as Relation, connectionId: r?.id ?? null, note: r?.note ?? '',
    mutual: (theirs.get(u.id) ?? []).filter(id => mine.includes(id)).length,
  };
}
export type MemberCard = ReturnType<typeof card>;

export async function toCards(viewer: Viewer, ids: string[]) {
  const hidden = await blockedIds(viewer.id);
  const [rows, me, rel, mine, links] = await Promise.all([
    db.user.findMany({ where: { id: { in: ids.filter(i => !hidden.includes(i)) }, suspendedAt: null, profile: { isNot: null } }, include }),
    db.user.findUniqueOrThrow({ where: { id: viewer.id }, include }),
    relations(viewer.id),
    connectionIds(viewer.id),
    db.connection.findMany({ where: { status: 'ACCEPTED', OR: [{ requesterId: { in: ids } }, { addresseeId: { in: ids } }] } }),
  ]);
  const theirs = new Map<string, string[]>();
  for (const l of links) for (const [a, b] of [[l.requesterId, l.addresseeId], [l.addresseeId, l.requesterId]]) theirs.set(a, [...(theirs.get(a) ?? []), b]);
  const out = rows.map(u => card(u, matchable(me), rel, mine, theirs));
  return ids.flatMap(id => out.find(c => c.id === id) ?? []);
}

export type Filters = { q?: string; skill?: string; title?: string; industry?: string; stage?: string; location?: string; interest?: string; goal?: string; page?: number };
export const PAGE = 12;
export async function search(viewer: Viewer, f: Filters) {
  const hidden = [viewer.id, ...(await blockedIds(viewer.id))];
  const has = (v: string) => ({ contains: v.slice(0, 80), mode: 'insensitive' as const });
  const and: Prisma.UserWhereInput[] = [];
  // Filters on profile fields only match profiles the viewer is allowed to read.
  const open: Prisma.ProfileWhereInput = { OR: [{ visibility: 'MEMBERS' }, { visibility: 'CONNECTIONS', userId: { in: await connectionIds(viewer.id) } }] };
  const profile = (w: Prisma.ProfileWhereInput) => and.push({ profile: { is: { AND: [open, w] } } });
  if (f.q) and.push({ OR: [{ name: has(f.q) }, { username: has(f.q) }, { profile: { is: { AND: [open, { headline: has(f.q) }] } } }] });
  if (f.skill) and.push({ skills: { some: { skill: { name: has(f.skill) } } }, profile: { is: open } });
  if (f.title) profile({ OR: [{ currentRole: has(f.title) }, { headline: has(f.title) }] });
  if (f.industry) profile({ industry: has(f.industry) });
  if (f.stage) profile({ careerStage: f.stage });
  if (f.location) profile({ location: has(f.location), showLocation: true });
  if (f.interest) profile({ interests: { has: f.interest } });
  if (f.goal) profile({ goals: { has: f.goal } });
  const where: Prisma.UserWhereInput = {
    id: { notIn: hidden }, suspendedAt: null, username: { not: null },
    profile: { is: { searchable: true, visibility: { not: 'PRIVATE' }, onboardedAt: { not: null } } }, AND: and,
  };
  const page = Math.max(1, Math.floor(f.page || 1));
  const [rows, total] = await Promise.all([
    db.user.findMany({ where, select: { id: true }, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], skip: (page - 1) * PAGE, take: PAGE }),
    db.user.count({ where }),
  ]);
  const people = (await toCards(viewer, rows.map(r => r.id))).sort((a, b) => b.score - a.score);
  return { people, total, page, pages: Math.max(1, Math.ceil(total / PAGE)) };
}

export async function suggestions(viewer: Viewer, take = 6) {
  const skip = [viewer.id, ...(await blockedIds(viewer.id)), ...(await relations(viewer.id)).keys()];
  const rows = await db.user.findMany({
    where: { id: { notIn: skip }, suspendedAt: null, profile: { is: { searchable: true, visibility: 'MEMBERS', onboardedAt: { not: null }, connectionPolicy: { not: 'NOBODY' } } } },
    select: { id: true }, orderBy: { createdAt: 'desc' }, take: 100,
  });
  return (await toCards(viewer, rows.map(r => r.id))).sort((a, b) => b.score - a.score).slice(0, take);
}

export async function profile(viewer: Viewer, handle: string) {
  const u = await db.user.findUnique({
    where: { username: handle.toLowerCase() },
    include: { ...include, experiences: { orderBy: { createdAt: 'desc' } }, education: { orderBy: { createdAt: 'desc' } }, projects: { orderBy: { createdAt: 'desc' } }, certifications: { orderBy: { createdAt: 'desc' } }, mentorship: true },
  });
  if (!u?.profile) throw notFound('That profile');
  const self = u.id === viewer.id;
  if (!self && (u.suspendedAt || (await blockedIds(viewer.id)).includes(u.id))) throw notFound('That profile');
  const [c] = self ? [null] : await toCards(viewer, [u.id]);
  const full = canSee(u.profile.visibility, { self, connected: c?.relation === 'connected', staff: atLeast(viewer.role, 'MODERATOR') });
  const p = u.profile;
  const saved = (await db.bookmark.count({ where: { userId: viewer.id, profileUserId: u.id } })) > 0;
  return {
    id: u.id, username: u.username!, name: u.name, image: u.image, self, full, saved, card: c,
    details: full ? {
      ...p,
      location: self || p.showLocation ? p.location : '', company: self || p.showCompany ? p.company : '',
      skills: u.skills.map(s => s.skill.name), experiences: u.experiences, education: u.education,
      projects: u.projects, certifications: u.certifications, mentorship: u.mentorship,
    } : null,
  };
}
