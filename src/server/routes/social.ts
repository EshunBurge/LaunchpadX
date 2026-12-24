import { z } from 'zod';
import { db } from '../db';
import { notFound } from '../errors';
import { route } from '../http';
import * as feed from '../services/feed';
import * as chat from '../services/messaging';
import { httpUrl, text } from '@/lib/rules';
import { POST_TYPES } from '@/lib/constants';

const body = z.object({ body: text(2000) });

/** Server-sent events: tells an open chat when to refetch. Access is rechecked on every tick. */
function stream(req: Request, check: () => Promise<string>) {
  const enc = new TextEncoder();
  return new Response(new ReadableStream({
    async start(ctl) {
      let last = '';
      const end = Date.now() + 25_000;
      try {
        ctl.enqueue(enc.encode('retry: 1000\n\n'));
        while (Date.now() < end && !req.signal.aborted) {
          const now = await check();
          if (now !== last) { ctl.enqueue(enc.encode(`data: ${now}\n\n`)); last = now; }
          await new Promise(r => setTimeout(r, 2000));
        }
      } catch { /* access ended */ }
      try { ctl.close(); } catch { /* client left */ }
    },
  }), { headers: { 'content-type': 'text/event-stream', 'cache-control': 'private, no-store', 'x-accel-buffering': 'no' } });
}

export default [
  route('GET', '/posts', 'member', 'Read the feed (tab, tag, page)', {
    run: ({ user, query }) => feed.feed(user, { tab: (query.get('tab') as feed.Tab) || 'latest', tag: query.get('tag') || undefined, page: Number(query.get('page')) || 1 }),
  }),
  route('POST', '/posts', 'member', 'Create or share a post', {
    body: z.object({ body: text(3000), type: z.enum(POST_TYPES).default('TEXT'), link: httpUrl.default(''), images: z.array(z.string().max(500)).max(4).default([]), sharedPostId: z.string().max(60).optional() }),
    rate: [20, 600], run: ({ user, body }) => feed.createPost(user, body).then(p => ({ id: p.id })),
  }),
  route('PATCH', '/posts/:id', 'member', 'Edit your post', { body: z.object({ body: text(3000) }), run: ({ user, params, body }) => feed.editPost(user, params.id, body.body) }),
  route('DELETE', '/posts/:id', 'member', 'Delete your post (moderators: any)', { run: ({ user, params }) => feed.deletePost(user, params.id) }),
  route('PUT', '/posts/:id/like', 'member', 'Like', { run: ({ user, params }) => feed.like(user, params.id, true) }),
  route('DELETE', '/posts/:id/like', 'member', 'Unlike', { run: ({ user, params }) => feed.like(user, params.id, false) }),
  route('POST', '/posts/:id/comments', 'member', 'Comment', { body, rate: [30, 300], run: ({ user, params, body }) => feed.comment(user, params.id, body.body).then(c => ({ id: c.id })) }),
  route('PATCH', '/comments/:id', 'member', 'Edit your comment', { body, run: ({ user, params, body }) => feed.editComment(user, params.id, body.body) }),
  route('DELETE', '/comments/:id', 'member', 'Delete a comment', { run: ({ user, params }) => feed.deleteComment(user, params.id) }),

  route('GET', '/conversations', 'member', 'Your conversations (q)', { run: ({ user, query }) => chat.list(user, query.get('q') ?? '') }),
  route('POST', '/conversations', 'member', 'Open a conversation with a connection', { body: z.object({ userId: z.string().max(60) }), run: ({ user, body }) => chat.start(user, body.userId).then(c => ({ id: c.id })) }),
  route('GET', '/conversations/:id/messages', 'member', 'Message history; marks it read', { run: ({ user, params }) => chat.messages(user, params.id) }),
  route('POST', '/conversations/:id/messages', 'member', 'Send a message', { body, rate: [30, 60], run: ({ user, params, body }) => chat.send(user, params.id, body.body) }),
  route('GET', '/conversations/:id/stream', 'member', 'Live updates (text/event-stream)', {
    run: async ({ user, params, req }) => {
      await chat.conversation(user, params.id);
      return stream(req, async () => {
        const c = await chat.conversation(user, params.id);
        const last = await db.message.findFirst({ where: { conversationId: c.id }, orderBy: { createdAt: 'desc' }, select: { id: true } });
        return `${last?.id ?? ''}:${c.otherReadAt.getTime()}`;
      });
    },
  }),

  route('GET', '/notifications', 'member', 'Your notifications', { run: ({ user }) => db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 60 }) }),
  route('POST', '/notifications/read-all', 'member', 'Mark all as read', { run: ({ user }) => db.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } }).then(() => null) }),
  route('POST', '/notifications/:id/read', 'member', 'Mark one as read', {
    run: async ({ user, params }) => { const r = await db.notification.updateMany({ where: { id: params.id, userId: user.id }, data: { readAt: new Date() } }); if (!r.count) throw notFound(); },
  }),
  route('DELETE', '/notifications/:id', 'member', 'Delete a notification', {
    run: async ({ user, params }) => { const r = await db.notification.deleteMany({ where: { id: params.id, userId: user.id } }); if (!r.count) throw notFound(); },
  }),
  route('PUT', '/notification-preferences', 'member', 'Save notification preferences', {
    body: z.object({ inApp: z.boolean(), email: z.boolean(), connections: z.boolean(), messages: z.boolean(), activity: z.boolean() }),
    run: ({ user, body }) => db.notificationPreference.upsert({ where: { userId: user.id }, update: body, create: { userId: user.id, ...body } }).then(() => null),
  }),
];
