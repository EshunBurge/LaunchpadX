import { z } from 'zod';
import { db } from '../db';
import { bad, conflict, notFound } from '../errors';
import { route } from '../http';
import * as community from '../services/community';
import * as admin from '../services/admin';
import { findVisible } from '../services/feed';
import { reachable, audit } from '../services/shared';
import { atLeast, httpUrl, opt, text } from '@/lib/rules';
import { HELP_AREAS, OPP_CATEGORIES, SKILLS } from '@/lib/constants';

const list = (all: string[]) => z.array(z.string()).max(all.length).transform(v => all.filter(x => v.includes(x)));
const future = z.coerce.date({ error: 'Enter a valid date.' });

async function bookmark(userId: string, kind: string, id: string, on: boolean) {
  const field = ({ post: 'postId', profile: 'profileUserId', event: 'eventId' } as Record<string, 'postId' | 'profileUserId' | 'eventId'>)[kind];
  if (!field) throw notFound();
  if (!on) return void (await db.bookmark.deleteMany({ where: { userId, [field]: id } }));
  await db.bookmark.createMany({ data: { userId, [field]: id }, skipDuplicates: true });
}

export default [
  route('PUT', '/mentorship/profile', 'member', 'Choose to mentor or find a mentor', {
    body: z.object({ isMentor: z.boolean(), seekingMentor: z.boolean(), expertise: list(SKILLS), areas: list(HELP_AREAS), experience: opt(600), availability: opt(200), description: opt(1000) }),
    run: ({ user, body }) => db.mentorshipProfile.upsert({ where: { userId: user.id }, update: body, create: { userId: user.id, ...body } }).then(() => null),
  }),
  route('POST', '/mentorship/requests', 'member', 'Ask someone to mentor you', { body: z.object({ mentorId: z.string().max(60), message: text(600) }), rate: [10, 3600], run: ({ user, body }) => community.requestMentor(user, body.mentorId, body.message) }),
  route('POST', '/mentorship/requests/:id/respond', 'member', 'Accept or decline', { body: z.object({ accept: z.boolean() }), run: ({ user, params, body }) => community.respondMentor(user, params.id, body.accept) }),
  route('DELETE', '/mentorship/relationships/:id', 'member', 'End a mentorship', { run: ({ user, params }) => community.endMentorship(user, params.id) }),

  route('POST', '/opportunities', 'member', 'Submit an opportunity (members wait for review)', {
    body: z.object({ title: text(120), organization: text(100), description: text(3000), category: z.enum(OPP_CATEGORIES), location: opt(100), remote: z.boolean().default(false), requirements: opt(1500), applyUrl: httpUrl.refine(v => v !== '', 'Add the application link.'), closesAt: z.union([z.literal(''), future]).optional() }),
    rate: [10, 3600],
    run: async ({ user, body }) => {
      const status = atLeast(user.role, 'MODERATOR') ? 'APPROVED' : 'PENDING';
      const o = await db.opportunity.create({ data: { ...body, closesAt: body.closesAt || null, authorId: user.id, status } });
      return { id: o.id, status };
    },
  }),
  route('DELETE', '/opportunities/:id', 'member', 'Delete your opportunity', {
    run: async ({ user, params }) => { const r = await db.opportunity.deleteMany({ where: { id: params.id, authorId: user.id } }); if (!r.count) throw notFound(); },
  }),
  route('PUT', '/opportunities/:id/bookmark', 'member', 'Save an opportunity', {
    run: async ({ user, params }) => {
      if (!(await db.opportunity.count({ where: { id: params.id, status: 'APPROVED' } }))) throw notFound('That opportunity');
      await db.opportunityBookmark.createMany({ data: { userId: user.id, opportunityId: params.id }, skipDuplicates: true });
    },
  }),
  route('DELETE', '/opportunities/:id/bookmark', 'member', 'Unsave', { run: ({ user, params }) => db.opportunityBookmark.deleteMany({ where: { userId: user.id, opportunityId: params.id } }).then(() => null) }),

  route('PUT', '/bookmarks/:kind/:id', 'member', 'Save a post, profile or event', {
    run: async ({ user, params }) => {
      if (params.kind === 'post') await findVisible(user, params.id);
      if (params.kind === 'profile') await reachable(user.id, params.id);
      if (params.kind === 'event' && !(await db.event.count({ where: { id: params.id, removedAt: null } }))) throw notFound('That event');
      await bookmark(user.id, params.kind, params.id, true);
    },
  }),
  route('DELETE', '/bookmarks/:kind/:id', 'member', 'Remove a saved item', { run: ({ user, params }) => bookmark(user.id, params.kind, params.id, false) }),

  route('PUT', '/communities/:id/membership', 'member', 'Join a group', { run: ({ user, params }) => community.join(user, params.id) }),
  route('DELETE', '/communities/:id/membership', 'member', 'Leave a group', { run: ({ user, params }) => community.leave(user, params.id) }),
  route('PATCH', '/communities/:id/members/:userId', 'member', 'Change or remove a group member (owners, moderators)', { body: z.object({ role: z.enum(['MEMBER', 'MODERATOR', 'OWNER', 'REMOVE']) }), run: ({ user, params, body }) => community.setMember(user, params.id, params.userId, body.role) }),
  route('POST', '/communities/:id/posts', 'member', 'Start a discussion', { body: z.object({ title: text(120), body: text(3000) }), rate: [20, 600], run: ({ user, params, body }) => community.groupPost(user, params.id, body.title, body.body).then(p => ({ id: p.id })) }),
  route('DELETE', '/community-posts/:id', 'member', 'Remove a discussion', { run: ({ user, params }) => community.removeGroupPost(user, params.id) }),

  route('POST', '/events', 'member', 'Create an event', {
    body: z.object({ name: text(120), description: text(2000), startsAt: future.refine(d => d > new Date(), 'Choose a future date and time.'), location: text(200) }),
    rate: [10, 3600], run: ({ user, body }) => db.event.create({ data: { ...body, organizerId: user.id } }).then(e => ({ id: e.id })),
  }),
  route('DELETE', '/events/:id', 'member', 'Cancel your event', {
    run: async ({ user, params }) => { const r = await db.event.deleteMany({ where: { id: params.id, ...(atLeast(user.role, 'MODERATOR') ? {} : { organizerId: user.id }) } }); if (!r.count) throw notFound(); },
  }),
  route('PUT', '/events/:id/rsvp', 'member', 'RSVP', {
    run: async ({ user, params }) => {
      if (!(await db.event.count({ where: { id: params.id, removedAt: null, startsAt: { gt: new Date() } } }))) throw bad('RSVPs are closed for this event.');
      await db.eventRSVP.createMany({ data: { eventId: params.id, userId: user.id }, skipDuplicates: true });
    },
  }),
  route('DELETE', '/events/:id/rsvp', 'member', 'Cancel RSVP', { run: ({ user, params }) => db.eventRSVP.deleteMany({ where: { eventId: params.id, userId: user.id } }).then(() => null) }),

  route('POST', '/admin/users/:id/suspension', 'ADMIN', 'Suspend or restore an account', { body: z.object({ suspended: z.boolean() }), run: ({ user, params, body }) => admin.suspend(user, params.id, body.suspended) }),
  route('PUT', '/admin/users/:id/role', 'SUPERADMIN', 'Change a role', { body: z.object({ role: z.enum(['USER', 'MODERATOR', 'ADMIN', 'SUPERADMIN']) }), run: ({ user, params, body }) => admin.setRole(user, params.id, body.role) }),
  route('POST', '/admin/reports/:id', 'MODERATOR', 'Dismiss a report or remove the content', { body: z.object({ action: z.enum(['dismiss', 'remove']) }), run: ({ user, params, body }) => admin.resolveReport(user, params.id, body.action) }),
  route('POST', '/admin/opportunities/:id', 'MODERATOR', 'Approve or remove an opportunity', {
    body: z.object({ status: z.enum(['APPROVED', 'REMOVED']) }),
    run: async ({ user, params, body }) => { await db.$transaction(async tx => { await tx.opportunity.update({ where: { id: params.id }, data: body }); await audit(tx, user.id, `opportunity.${body.status.toLowerCase()}`, params.id); }); },
  }),
  route('POST', '/admin/announcements', 'ADMIN', 'Send a platform announcement', { body: z.object({ title: text(80), body: text(500) }), rate: [5, 3600], run: ({ user, body }) => admin.announce(user, body.title, body.body) }),
  route('POST', '/admin/communities', 'ADMIN', 'Create a group (you become owner)', {
    body: z.object({ name: text(60, 3), description: text(400) }),
    run: async ({ user, body }) => {
      const slug = body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      if (!slug || (await db.community.count({ where: { OR: [{ slug }, { name: body.name }] } }))) throw conflict('Choose a different group name.');
      await db.community.create({ data: { ...body, slug, members: { create: { userId: user.id, role: 'OWNER' } } } });
      await audit(db, user.id, 'community.create', slug);
    },
  }),
  route('DELETE', '/admin/communities/:id', 'ADMIN', 'Delete a group', { run: async ({ user, params }) => { await db.community.delete({ where: { id: params.id } }); await audit(db, user.id, 'community.delete', params.id); } }),
];
