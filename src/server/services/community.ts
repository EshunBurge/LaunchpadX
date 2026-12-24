import type { MemberRole } from '@prisma/client';
import { db } from '../db';
import { bad, conflict, forbidden, notFound } from '../errors';
import { atLeast } from '@/lib/rules';
import { audit, blockedIds, notify, reachable } from './shared';
import type { Viewer } from '../session';

// ---- Mentorship ----
export async function requestMentor(me: Viewer, mentorId: string, message: string) {
  if (mentorId === me.id) throw bad("You can't mentor yourself.");
  await reachable(me.id, mentorId);
  if (!(await db.mentorshipProfile.findFirst({ where: { userId: mentorId, isMentor: true } }))) throw forbidden('This member is not taking mentees.');
  if (await db.mentorshipRelationship.count({ where: { mentorId, menteeId: me.id, endedAt: null } })) throw conflict('You already have this mentorship.');
  if (await db.mentorshipRequest.count({ where: { mentorId, menteeId: me.id } })) throw conflict('You already sent a request.');
  await db.mentorshipRequest.create({ data: { mentorId, menteeId: me.id, message } });
  await notify(mentorId, me.id, 'MENTORSHIP', `${me.name} asked you to mentor her`, '/mentorship');
}
export async function respondMentor(me: Viewer, id: string, accept: boolean) {
  const r = await db.mentorshipRequest.findFirst({ where: { id, mentorId: me.id } });
  if (!r) throw notFound('That request');
  if (accept) await reachable(me.id, r.menteeId);
  await db.$transaction(async tx => {
    await tx.mentorshipRequest.delete({ where: { id } });
    if (accept) await tx.mentorshipRelationship.create({ data: { mentorId: me.id, menteeId: r.menteeId } });
  });
  if (accept) await notify(r.menteeId, me.id, 'MENTORSHIP', `${me.name} accepted your mentorship request`, '/mentorship');
}
export async function endMentorship(me: Viewer, id: string) {
  const { count } = await db.mentorshipRelationship.updateMany({ where: { id, endedAt: null, OR: [{ mentorId: me.id }, { menteeId: me.id }] }, data: { endedAt: new Date() } });
  if (!count) throw notFound('That mentorship');
}

// ---- Groups ----
const membership = (communityId: string, userId: string) => db.communityMember.findUnique({ where: { communityId_userId: { communityId, userId } } });
export const canRunGroup = (me: Viewer, role?: MemberRole) => atLeast(me.role, 'MODERATOR') || role === 'OWNER' || role === 'MODERATOR';

export async function join(me: Viewer, communityId: string) {
  if (!(await db.community.findUnique({ where: { id: communityId } }))) throw notFound('That group');
  await db.communityMember.createMany({ data: { communityId, userId: me.id }, skipDuplicates: true });
}
export async function leave(me: Viewer, communityId: string) {
  const m = await membership(communityId, me.id);
  if (m?.role === 'OWNER' && (await db.communityMember.count({ where: { communityId, role: 'OWNER' } })) === 1) throw bad('Make someone else an owner before you leave.');
  await db.communityMember.deleteMany({ where: { communityId, userId: me.id } });
}
export async function setMember(me: Viewer, communityId: string, userId: string, role: MemberRole | 'REMOVE') {
  const mine = await membership(communityId, me.id), theirs = await membership(communityId, userId);
  if (!theirs) throw notFound('That member');
  const owner = mine?.role === 'OWNER' || atLeast(me.role, 'ADMIN');
  if (!owner && !(mine?.role === 'MODERATOR' && role === 'REMOVE' && theirs.role === 'MEMBER')) throw forbidden();
  if (userId === me.id) throw bad('Use Leave group for yourself.');
  if (role === 'REMOVE') await db.communityMember.delete({ where: { communityId_userId: { communityId, userId } } });
  else await db.communityMember.update({ where: { communityId_userId: { communityId, userId } }, data: { role } });
  await audit(db, me.id, `group.member.${role.toLowerCase()}`, userId, communityId);
}
export async function groupPost(me: Viewer, communityId: string, title: string, body: string) {
  if (!(await membership(communityId, me.id))) throw forbidden('Join the group to post in it.');
  return db.communityPost.create({ data: { communityId, authorId: me.id, title, body } });
}
export async function removeGroupPost(me: Viewer, id: string) {
  const p = await db.communityPost.findFirst({ where: { id, removedAt: null } });
  if (!p) throw notFound('That post');
  if (p.authorId !== me.id && !canRunGroup(me, (await membership(p.communityId, me.id))?.role)) throw forbidden();
  await db.communityPost.update({ where: { id }, data: { removedAt: new Date() } });
  if (p.authorId !== me.id) await audit(db, me.id, 'group.post.remove', id);
}
export async function groupPage(me: Viewer, slug: string) {
  const hidden = await blockedIds(me.id);
  const user = { select: { id: true, name: true, username: true, image: true } } as const;
  const g = await db.community.findUnique({
    where: { slug },
    include: {
      posts: { where: { removedAt: null, authorId: { notIn: hidden }, author: { suspendedAt: null } }, include: { author: user }, orderBy: { createdAt: 'desc' }, take: 50 },
      members: { where: { userId: { notIn: hidden }, user: { suspendedAt: null } }, include: { user }, orderBy: { joinedAt: 'asc' }, take: 60 },
      _count: { select: { members: true } },
    },
  });
  if (!g) throw notFound('That group');
  return { ...g, myRole: (await membership(g.id, me.id))?.role };
}
