import type { Role } from '@prisma/client';
import { db } from '../db';
import { bad, forbidden, notFound } from '../errors';
import { canModerateUser, atLeast } from '@/lib/rules';
import { audit } from './shared';
import type { Viewer } from '../session';

export async function suspend(me: Viewer, userId: string, on: boolean) {
  const u = await db.user.findUnique({ where: { id: userId } });
  if (!u) throw notFound('That member');
  if (!canModerateUser(me.role, u.role)) throw forbidden();
  await db.$transaction(async tx => {
    await tx.user.update({ where: { id: userId }, data: { suspendedAt: on ? new Date() : null } });
    if (on) await tx.session.deleteMany({ where: { userId } });
    await audit(tx, me.id, on ? 'user.suspend' : 'user.restore', userId);
  });
}
export async function setRole(me: Viewer, userId: string, role: Role) {
  if (!atLeast(me.role, 'SUPERADMIN')) throw forbidden();
  if (userId === me.id) throw bad("You can't change your own role.");
  await db.$transaction(async tx => {
    await tx.user.update({ where: { id: userId }, data: { role } });
    await audit(tx, me.id, 'user.role', userId, role);
  });
}
export async function resolveReport(me: Viewer, id: string, action: 'dismiss' | 'remove') {
  const r = await db.report.findUnique({ where: { id } });
  if (!r) throw notFound('That report');
  const now = new Date(), t = r.targetId;
  if (action === 'remove' && r.targetType === 'USER') await suspend(me, t, true);
  await db.$transaction(async tx => {
    if (action === 'remove') {
      if (r.targetType === 'POST') await tx.post.updateMany({ where: { id: t }, data: { removedAt: now } });
      if (r.targetType === 'COMMENT') await tx.comment.deleteMany({ where: { id: t } });
      if (r.targetType === 'MESSAGE') await tx.message.deleteMany({ where: { id: t } });
      if (r.targetType === 'OPPORTUNITY') await tx.opportunity.updateMany({ where: { id: t }, data: { status: 'REMOVED' } });
      if (r.targetType === 'COMMUNITY_POST') await tx.communityPost.updateMany({ where: { id: t }, data: { removedAt: now } });
      if (r.targetType === 'EVENT') await tx.event.updateMany({ where: { id: t }, data: { removedAt: now } });
    }
    await tx.report.updateMany({ where: { targetType: r.targetType, targetId: t, status: 'OPEN' }, data: { status: action === 'remove' ? 'RESOLVED' : 'DISMISSED', resolvedAt: now } });
    await audit(tx, me.id, `report.${action}`, t, r.targetType);
  });
}
export async function announce(me: Viewer, title: string, body: string) {
  const users = await db.user.findMany({ where: { suspendedAt: null }, select: { id: true, preferences: true } });
  await db.$transaction(async tx => {
    await tx.announcement.create({ data: { title, body } });
    await tx.notification.createMany({ data: users.filter(u => u.preferences?.inApp !== false).map(u => ({ userId: u.id, type: 'ANNOUNCEMENT' as const, text: `${title}: ${body}`.slice(0, 300), href: '/notifications' })) });
    await audit(tx, me.id, 'announcement.create', '', title);
  });
}
