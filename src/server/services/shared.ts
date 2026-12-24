import type { NotificationType, Prisma } from '@prisma/client';
import { db } from '../db';
import { sendEmail } from '../email';
import { env } from '../env';
import { notFound } from '../errors';
import { pairKey } from '@/lib/rules';

type Tx = Prisma.TransactionClient;

/** Ids hidden from this member: blocked in either direction. */
export async function blockedIds(userId: string) {
  const rows = await db.block.findMany({ where: { OR: [{ blockerId: userId }, { blockedId: userId }] } });
  return rows.map(r => (r.blockerId === userId ? r.blockedId : r.blockerId));
}
export async function connectionIds(userId: string) {
  const rows = await db.connection.findMany({ where: { status: 'ACCEPTED', OR: [{ requesterId: userId }, { addresseeId: userId }] } });
  return rows.map(r => (r.requesterId === userId ? r.addresseeId : r.requesterId));
}
export const connected = async (a: string, b: string) =>
  (await db.connection.count({ where: { pairKey: pairKey(a, b), status: 'ACCEPTED' } })) > 0;

/** Another member who exists, is active and has no block with the viewer. */
export async function reachable(viewerId: string, targetId: string) {
  const target = await db.user.findFirst({ where: { id: targetId, suspendedAt: null }, include: { profile: true } });
  if (!target?.profile || (await blockedIds(viewerId)).includes(targetId)) throw notFound('That member');
  return target as typeof target & { profile: NonNullable<typeof target.profile> };
}
export const audit = (tx: Tx, actorId: string, action: string, targetId = '', detail = '') =>
  tx.auditLog.create({ data: { actorId, action, targetId, detail } });

const PREF: Record<NotificationType, 'connections' | 'messages' | 'activity' | null> = {
  CONNECTION_REQUEST: 'connections', CONNECTION_ACCEPTED: 'connections', MESSAGE: 'messages',
  LIKE: 'activity', COMMENT: 'activity', MENTION: 'activity', MENTORSHIP: 'connections', ANNOUNCEMENT: null,
};
/** Creates a notification (and optional email) honouring preferences and blocks. */
export async function notify(userId: string, actorId: string, type: NotificationType, text: string, href: string) {
  if (userId === actorId || (await blockedIds(userId)).includes(actorId)) return;
  const [p, user] = await Promise.all([db.notificationPreference.findUnique({ where: { userId } }), db.user.findUnique({ where: { id: userId } })]);
  const key = PREF[type];
  if (!user || (p && key && !p[key])) return;
  if (p?.inApp !== false) await db.notification.create({ data: { userId, actorId, type, text, href } });
  // Email bodies never include message or post content.
  if (p?.email) await sendEmail(user.email, 'New activity on LaunchpadX', `${text}\n${env.url}${href}`).catch(() => console.error('notification email failed'));
}
