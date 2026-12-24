import type { ReportTarget } from '@prisma/client';
import { db } from '../db';
import { bad, notFound } from '../errors';
import { pairKey } from '@/lib/rules';
import { findVisible } from './feed';
import type { Viewer } from '../session';

export async function block(me: Viewer, targetId: string) {
  if (targetId === me.id) throw bad("You can't block yourself.");
  if (!(await db.user.findUnique({ where: { id: targetId } }))) throw notFound('That member');
  await db.$transaction([
    db.block.createMany({ data: { blockerId: me.id, blockedId: targetId }, skipDuplicates: true }),
    db.connection.deleteMany({ where: { pairKey: pairKey(me.id, targetId) } }),
    db.mentorshipRequest.deleteMany({ where: { OR: [{ menteeId: me.id, mentorId: targetId }, { menteeId: targetId, mentorId: me.id }] } }),
    db.mentorshipRelationship.updateMany({ where: { endedAt: null, OR: [{ menteeId: me.id, mentorId: targetId }, { menteeId: targetId, mentorId: me.id }] }, data: { endedAt: new Date() } }),
    db.bookmark.deleteMany({ where: { OR: [{ userId: me.id, profileUserId: targetId }, { userId: targetId, profileUserId: me.id }] } }),
    db.notification.deleteMany({ where: { OR: [{ userId: me.id, actorId: targetId }, { userId: targetId, actorId: me.id }] } }),
  ]);
}
export const unblock = (me: Viewer, targetId: string) => db.block.deleteMany({ where: { blockerId: me.id, blockedId: targetId } });

/** Checks the reporter can actually see the item, and keeps a copy for moderators. */
async function snapshot(me: Viewer, type: ReportTarget, id: string): Promise<string> {
  const need = <T>(v: T | null): T => { if (!v) throw notFound(); return v; };
  switch (type) {
    case 'USER': return need(await db.user.findUnique({ where: { id } })).name;
    case 'POST': return (await findVisible(me, id)).body;
    case 'COMMENT': { const c = need(await db.comment.findUnique({ where: { id } })); await findVisible(me, c.postId); return c.body; }
    case 'OPPORTUNITY': return need(await db.opportunity.findFirst({ where: { id, status: 'APPROVED' } })).title;
    case 'COMMUNITY_POST': return need(await db.communityPost.findFirst({ where: { id, removedAt: null } })).body;
    case 'EVENT': return need(await db.event.findFirst({ where: { id, removedAt: null } })).name;
    // A private message is only shared with moderators when a participant reports it.
    case 'MESSAGE': return need(await db.message.findFirst({ where: { id, senderId: { not: me.id }, conversation: { participants: { some: { userId: me.id } } } } })).body;
  }
}
export async function report(me: Viewer, targetType: ReportTarget, targetId: string, reason: string) {
  const copy = (await snapshot(me, targetType, targetId)).slice(0, 2000);
  await db.report.upsert({
    where: { reporterId_targetType_targetId: { reporterId: me.id, targetType, targetId } },
    update: { reason, status: 'OPEN', resolvedAt: null }, create: { reporterId: me.id, targetType, targetId, reason, snapshot: copy },
  });
}
