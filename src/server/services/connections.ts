import { Prisma } from '@prisma/client';
import { db } from '../db';
import { bad, conflict, forbidden, notFound } from '../errors';
import { pairKey } from '@/lib/rules';
import { connectionIds, notify, reachable } from './shared';
import type { Viewer } from '../session';

export async function request(me: Viewer, targetId: string, note: string) {
  if (targetId === me.id) throw bad("You can't connect with yourself.");
  const target = await reachable(me.id, targetId);
  const policy = target.profile.connectionPolicy;
  if (policy === 'NOBODY') throw forbidden('This member is not accepting requests.');
  if (policy === 'MUTUALS') {
    const mine = await connectionIds(me.id);
    if (!(await connectionIds(targetId)).some(id => mine.includes(id))) throw forbidden('This member only accepts requests from people who share a connection.');
  }
  try {
    // The unique pairKey blocks duplicates in either direction, including races.
    const c = await db.connection.create({ data: { pairKey: pairKey(me.id, targetId), requesterId: me.id, addresseeId: targetId, note } });
    await notify(targetId, me.id, 'CONNECTION_REQUEST', `${me.name} wants to connect`, '/connections');
    return c;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw conflict('A request or connection already exists.');
    throw e;
  }
}
export async function respond(me: Viewer, id: string, accept: boolean) {
  // Only the addressee of a pending request can answer it.
  const where = { id, addresseeId: me.id, status: 'PENDING' as const };
  const c = await db.connection.findFirst({ where });
  if (!c) throw notFound('That request');
  if (!accept) return void (await db.connection.deleteMany({ where }));
  await reachable(me.id, c.requesterId);
  const { count } = await db.connection.updateMany({ where, data: { status: 'ACCEPTED' } });
  if (count) await notify(c.requesterId, me.id, 'CONNECTION_ACCEPTED', `${me.name} accepted your request`, `/u/${me.username}`);
}
/** Cancels an outgoing request or removes a connection. */
export async function remove(me: Viewer, id: string) {
  const { count } = await db.connection.deleteMany({
    where: { id, OR: [{ requesterId: me.id }, { addresseeId: me.id, status: 'ACCEPTED' }] },
  });
  if (!count) throw notFound('That connection');
}
