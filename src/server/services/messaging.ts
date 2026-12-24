import { db } from '../db';
import { forbidden, notFound } from '../errors';
import { pairKey } from '@/lib/rules';
import { blockedIds, connected, notify, reachable } from './shared';
import type { Viewer } from '../session';

async function assertMayMessage(me: Viewer, otherId: string) {
  const other = await reachable(me.id, otherId);
  if (!(await connected(me.id, otherId))) throw forbidden('You can only message your connections.');
  if (other.profile.messagePolicy === 'NOBODY') throw forbidden('This member is not receiving messages.');
  return other;
}
/** Returns the conversation only if the viewer takes part in it and no block applies. */
export async function conversation(me: Viewer, id: string) {
  const c = await db.conversation.findFirst({
    where: { id, participants: { some: { userId: me.id } } },
    include: { participants: { include: { user: { select: { id: true, name: true, username: true, image: true, suspendedAt: true } } } } },
  });
  const other = c?.participants.find(p => p.userId !== me.id);
  if (!c || !other || other.user.suspendedAt || (await blockedIds(me.id)).includes(other.userId)) throw notFound('That conversation');
  return { id: c.id, other: other.user, otherReadAt: other.lastReadAt };
}
export async function start(me: Viewer, otherId: string) {
  await assertMayMessage(me, otherId);
  const key = pairKey(me.id, otherId);
  return db.conversation.upsert({ where: { pairKey: key }, update: {}, create: { pairKey: key, participants: { create: [{ userId: me.id }, { userId: otherId }] } } });
}
export async function list(me: Viewer, q = '') {
  const hidden = await blockedIds(me.id);
  const rows = await db.conversation.findMany({
    where: { participants: { some: { userId: me.id } }, AND: { participants: { some: { userId: { notIn: [me.id, ...hidden] }, user: { suspendedAt: null, ...(q && { name: { contains: q.slice(0, 80), mode: 'insensitive' as const } }) } } } } },
    include: { participants: { include: { user: { select: { id: true, name: true, username: true, image: true } } } }, messages: { orderBy: { createdAt: 'desc' }, take: 1 } },
    orderBy: { updatedAt: 'desc' }, take: 50,
  });
  return rows.map(c => {
    const mine = c.participants.find(p => p.userId === me.id)!;
    const last = c.messages[0];
    return { id: c.id, other: c.participants.find(p => p.userId !== me.id)!.user, last: last?.body ?? '', at: c.updatedAt, unread: !!last && last.senderId !== me.id && last.createdAt > mine.lastReadAt };
  });
}
export async function messages(me: Viewer, conversationId: string) {
  const c = await conversation(me, conversationId);
  await db.conversationParticipant.update({ where: { conversationId_userId: { conversationId, userId: me.id } }, data: { lastReadAt: new Date() } });
  const rows = await db.message.findMany({ where: { conversationId }, orderBy: { createdAt: 'desc' }, take: 200 });
  return { otherReadAt: c.otherReadAt, messages: rows.reverse().map(m => ({ id: m.id, body: m.body, mine: m.senderId === me.id, at: m.createdAt })) };
}
export async function send(me: Viewer, conversationId: string, body: string) {
  const c = await conversation(me, conversationId);
  await assertMayMessage(me, c.other.id);
  const now = new Date();
  const [m] = await db.$transaction([
    db.message.create({ data: { conversationId, senderId: me.id, body, createdAt: now } }),
    db.conversation.update({ where: { id: conversationId }, data: { updatedAt: now } }),
    db.conversationParticipant.update({ where: { conversationId_userId: { conversationId, userId: me.id } }, data: { lastReadAt: now } }),
  ]);
  // At most one unread message notification per conversation.
  const href = `/messages/${conversationId}`;
  if (!(await db.notification.count({ where: { userId: c.other.id, type: 'MESSAGE', href, readAt: null } })))
    await notify(c.other.id, me.id, 'MESSAGE', `New message from ${me.name}`, href);
  return { id: m.id };
}
