import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BASE, Client, db, mailLink, member, PASSWORD, signUpBody } from './helpers';

type M = Awaited<ReturnType<typeof member>>;
let a: M, b: M, c: M, admin: M;
beforeAll(async () => {
  [a, b, c, admin] = [await member('ann', { skills: ['Python'] }), await member('bea', { skills: ['Python'] }), await member('cat'), await member('adm')];
  await db.user.update({ where: { id: admin.id }, data: { role: 'ADMIN' } });
});
afterAll(() => db.$disconnect());

describe('registration and login', () => {
  it('requires the age and terms confirmation', async () => {
    const res = await new Client().auth('/sign-up/email', { ...signUpBody('young_one'), isAdult: false });
    expect(res.status).toBe(400);
  });
  it('rejects a taken username and weak password', async () => {
    expect((await new Client().auth('/sign-up/email', { ...signUpBody(a.handle), email: 'other@example.test' })).status).toBe(422);
    expect((await new Client().auth('/sign-up/email', { ...signUpBody('weak_pw'), password: 'short' })).status).toBe(400);
  });
  it('never creates a second account for one email', async () => {
    await new Client().auth('/sign-up/email', { ...signUpBody('second_name'), email: a.email });
    expect(await db.user.count({ where: { email: a.email } })).toBe(1);
  });
  it('ignores a role sent by the client', async () => {
    await new Client().auth('/sign-up/email', { ...signUpBody('sneaky_one'), role: 'SUPERADMIN' });
    expect((await db.user.findUnique({ where: { username: 'sneaky_one' } }))?.role ?? 'USER').toBe('USER');
    await a.auth('/update-user', { role: 'ADMIN' });
    expect((await db.user.findUniqueOrThrow({ where: { id: a.id } })).role).toBe('USER');
  });
  it('blocks unverified logins and stores an Argon2 hash', async () => {
    const x = new Client();
    await x.auth('/sign-up/email', signUpBody('unverified_one'));
    expect((await x.auth('/sign-in/email', { email: 'unverified_one@example.test', password: PASSWORD })).status).toBe(403);
    const acct = await db.account.findFirstOrThrow({ where: { user: { username: 'unverified_one' } } });
    expect(acct.password).toMatch(/^\$argon2id\$/);
  });
  it('logs out, logs back in, and resets a password', async () => {
    const u = await member('rst');
    await u.auth('/sign-out', {});
    expect((await u.api('/connections')).status).toBe(401);
    expect((await u.auth('/sign-in/email', { email: u.email, password: PASSWORD })).status).toBe(200);
    await u.auth('/request-password-reset', { email: u.email, redirectTo: '/reset-password' });
    const link = new URL(await mailLink(u.email, /Reset/));
    const token = link.pathname.split('/').pop();
    expect((await u.auth('/reset-password', { token, newPassword: 'Another-Secret-12' })).status).toBe(200);
    expect((await u.api('/connections')).status).toBe(401); // old sessions end
    expect((await u.auth('/sign-in/email', { email: u.email, password: 'Another-Secret-12' })).status).toBe(200);
    expect((await u.auth('/delete-user', { password: 'Another-Secret-12' })).status).toBe(200);
    expect(await db.user.count({ where: { id: u.id } })).toBe(0);
  });
});

describe('account security', () => {
  it('changes email only after the new address is confirmed, and changes password', async () => {
    const u = await member('chg'), next = `new_${u.handle}@example.test`;
    expect((await u.auth('/change-email', { newEmail: next, callbackURL: '/settings' })).status).toBe(200);
    expect((await db.user.findUniqueOrThrow({ where: { id: u.id } })).email).toBe(u.email);
    await u.raw((await mailLink(next, /./)).replace(BASE, ''));
    expect((await db.user.findUniqueOrThrow({ where: { id: u.id } })).email).toBe(next);
    expect((await u.auth('/change-password', { currentPassword: 'wrong-password-1', newPassword: 'Another-Secret-12' })).status).toBe(400);
    expect((await u.auth('/change-password', { currentPassword: PASSWORD, newPassword: 'Another-Secret-12', revokeOtherSessions: true })).status).toBe(200);
  });
  it('signs out other sessions', async () => {
    const u = await member('ses'), second = new Client();
    await second.auth('/sign-in/email', { email: u.email, password: PASSWORD });
    expect((await second.api('/connections')).status).toBe(200);
    await u.auth('/revoke-other-sessions', {});
    expect((await second.api('/connections')).status).toBe(401);
    expect((await u.api('/connections')).status).toBe(200);
  });
  it('removes uploaded files with the account and closes the unchecked update endpoint', async () => {
    const u = await member('del');
    expect((await u.auth('/update-user', { image: 'https://evil.example/t.gif' })).status).toBe(403);
    const f = new FormData();
    f.set('file', new File([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')], 'a.png', { type: 'image/png' }));
    const url: string = (await u.api('/uploads', 'POST', f)).data.url;
    // Holds for both local and database storage.
    const onDisk = () => existsSync(`.uploads/${url.split('/').pop()}`);
    const stored = async () => (await db.upload.findUnique({ where: { url } }))!;
    expect(onDisk() || !!(await stored()).data).toBe(true);
    expect((await u.auth('/delete-user', { password: PASSWORD })).status).toBe(200);
    expect(await db.upload.count({ where: { url } })).toBe(0);
    expect(onDisk()).toBe(false);
  });
});

describe('profiles and privacy', () => {
  it('saves profile updates and rejects unsafe links and unknown fields', async () => {
    expect((await a.api('/me/profile', 'PATCH', { headline: 'Builder', location: 'Orlando' })).status).toBe(200);
    expect((await a.api('/me/profile', 'PATCH', { githubUrl: 'javascript:alert(1)' })).status).toBe(400);
    expect((await a.api('/me/profile', 'PATCH', { role: 'ADMIN' })).status).toBe(400);
  });
  it('hides private fields from profiles and search', async () => {
    await c.api('/me/profile', 'PATCH', { visibility: 'CONNECTIONS', headline: 'Secret headline', skills: ['Robotics'] });
    expect((await a.api(`/members/${c.handle}`)).data.details).toBeNull();
    expect(JSON.stringify((await a.api(`/members?q=${c.handle}`)).data)).not.toContain('Secret headline');
    expect((await a.api('/members?skill=Robotics')).data.people.map((p: any) => p.id)).not.toContain(c.id);
    await c.api('/me/profile', 'PATCH', { visibility: 'MEMBERS', searchable: false });
    expect((await a.api(`/members?q=${c.handle}`)).data.total).toBe(0);
    await c.api('/me/profile', 'PATCH', { searchable: true });
  });
  it('only lets the owner remove a profile entry', async () => {
    await a.api('/me/sections/project', 'POST', { title: 'Compiler' });
    const p = await db.project.findFirstOrThrow({ where: { userId: a.id } });
    expect((await b.api(`/me/sections/project/${p.id}`, 'DELETE')).status).toBe(404);
    expect((await a.api(`/me/sections/project/${p.id}`, 'DELETE')).status).toBe(200);
  });
});

describe('connections', () => {
  it('prevents self and duplicate requests, and only the recipient can accept', async () => {
    expect((await a.api('/connections', 'POST', { userId: a.id })).status).toBe(400);
    const sent = await a.api('/connections', 'POST', { userId: b.id, note: 'hi' });
    expect(sent.status).toBe(200);
    expect((await a.api('/connections', 'POST', { userId: b.id })).status).toBe(409);
    expect((await b.api('/connections', 'POST', { userId: a.id })).status).toBe(409);
    expect((await a.api(`/connections/${sent.data.id}/respond`, 'POST', { accept: true })).status).toBe(404);
    expect((await c.api(`/connections/${sent.data.id}`, 'DELETE')).status).toBe(404);
    expect((await b.api(`/connections/${sent.data.id}/respond`, 'POST', { accept: true })).status).toBe(200);
    expect((await b.api('/notifications')).data.map((n: any) => n.type)).toContain('CONNECTION_REQUEST');
    expect((await a.api('/notifications')).data.map((n: any) => n.type)).toContain('CONNECTION_ACCEPTED');
  });
});

describe('feed', () => {
  let post: string;
  it('creates, likes once, comments and notifies', async () => {
    post = (await a.api('/posts', 'POST', { body: 'Shipped my first app #python' })).data.id;
    expect((await b.api(`/posts/${post}/like`, 'PUT')).status).toBe(200);
    await b.api(`/posts/${post}/like`, 'PUT');
    expect(await db.like.count({ where: { postId: post } })).toBe(1);
    expect((await b.api(`/posts/${post}/comments`, 'POST', { body: 'Congrats' })).status).toBe(200);
    const types = (await a.api('/notifications')).data.map((n: any) => n.type);
    expect(types).toEqual(expect.arrayContaining(['LIKE', 'COMMENT']));
    await b.api(`/posts/${post}/like`, 'DELETE');
    expect(await db.like.count({ where: { postId: post } })).toBe(0);
  });
  it('stops other members editing or deleting', async () => {
    expect((await b.api(`/posts/${post}`, 'PATCH', { body: 'hijack' })).status).toBe(404);
    expect((await b.api(`/posts/${post}`, 'DELETE')).status).toBe(404);
    const comment = await db.comment.findFirstOrThrow({ where: { postId: post } });
    expect((await c.api(`/comments/${comment.id}`, 'PATCH', { body: 'x' })).status).toBe(404);
    expect((await c.api(`/comments/${comment.id}`, 'DELETE')).status).toBe(404);
  });
  it('rejects announcements from members and images they do not own', async () => {
    expect((await a.api('/posts', 'POST', { body: 'x', type: 'ANNOUNCEMENT' })).status).toBe(403);
    expect((await a.api('/posts', 'POST', { body: 'x', images: ['https://evil.example/x.png'] })).status).toBe(400);
  });
  it('accepts real images and refuses disguised files', async () => {
    const send = (bytes: Uint8Array) => { const f = new FormData(); f.set('file', new File([bytes as BlobPart], 'a.png', { type: 'image/png' })); return a.api('/uploads', 'POST', f); };
    expect((await send(new TextEncoder().encode('<svg onload=alert(1)>'))).status).toBe(400);
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
    const ok = await send(png);
    expect(ok.status).toBe(200);
    expect(ok.data.url).toMatch(/\/api\/v1\/files\/[a-f0-9-]{36}\.webp$/);
    expect((await new Client().raw(ok.data.url)).status).toBe(401);
  });
});

describe('messaging', () => {
  let chat: string;
  it('works only between connections and only for participants', async () => {
    expect((await a.api('/conversations', 'POST', { userId: c.id })).status).toBe(403);
    chat = (await a.api('/conversations', 'POST', { userId: b.id })).data.id;
    expect((await a.api(`/conversations/${chat}/messages`, 'POST', { body: 'Hello!' })).status).toBe(200);
    expect((await b.api(`/conversations/${chat}/messages`)).data.messages[0].body).toBe('Hello!');
    expect((await c.api(`/conversations/${chat}/messages`)).status).toBe(404);
    expect((await c.api(`/conversations/${chat}/messages`, 'POST', { body: 'intrude' })).status).toBe(404);
    expect((await c.api(`/conversations/${chat}/stream`)).status).toBe(404);
    expect((await b.api('/notifications')).data.map((n: any) => n.type)).toContain('MESSAGE');
  });
  it('lets only a participant report a message', async () => {
    const m = await db.message.findFirstOrThrow({ where: { conversationId: chat } });
    expect((await c.api('/reports', 'POST', { targetType: 'MESSAGE', targetId: m.id, reason: 'x' })).status).toBe(404);
    expect((await b.api('/reports', 'POST', { targetType: 'MESSAGE', targetId: m.id, reason: 'spam' })).status).toBe(200);
  });
  it('cuts off contact after a block', async () => {
    expect((await b.api('/blocks', 'POST', { userId: a.id })).status).toBe(200);
    expect((await a.api(`/conversations/${chat}/messages`)).status).toBe(404);
    expect((await a.api(`/members/${b.handle}`)).status).toBe(404);
    expect((await a.api('/connections', 'POST', { userId: b.id })).status).toBe(404);
    expect((await a.api('/members?skill=Python')).data.people.map((p: any) => p.id)).not.toContain(b.id);
    await b.api(`/blocks/${a.id}`, 'DELETE');
  });
});

describe('programs and moderation', () => {
  it('runs mentorship separately from connections', async () => {
    expect((await a.api('/mentorship/requests', 'POST', { mentorId: c.id, message: 'help' })).status).toBe(403);
    await c.api('/mentorship/profile', 'PUT', { isMentor: true, seekingMentor: false, expertise: ['Python'], areas: [] });
    expect((await a.api('/mentorship/requests', 'POST', { mentorId: c.id, message: 'help' })).status).toBe(200);
    const r = await db.mentorshipRequest.findFirstOrThrow({ where: { menteeId: a.id } });
    expect((await b.api(`/mentorship/requests/${r.id}/respond`, 'POST', { accept: true })).status).toBe(404);
    expect((await c.api(`/mentorship/requests/${r.id}/respond`, 'POST', { accept: true })).status).toBe(200);
    expect(await db.mentorshipRelationship.count({ where: { menteeId: a.id, endedAt: null } })).toBe(1);
  });
  it('holds member listings for review', async () => {
    const o = await a.api('/opportunities', 'POST', { title: 'Test listing', organization: 'Test org', description: 'd', category: 'INTERNSHIP', applyUrl: 'https://example.com', remote: true, closesAt: '' });
    expect(o.data.status).toBe('PENDING');
    expect((await b.api(`/opportunities/${o.data.id}/bookmark`, 'PUT')).status).toBe(404);
    expect((await b.api(`/admin/opportunities/${o.data.id}`, 'POST', { status: 'APPROVED' })).status).toBe(403);
    expect((await admin.api(`/admin/opportunities/${o.data.id}`, 'POST', { status: 'APPROVED' })).status).toBe(200);
    expect((await b.api(`/opportunities/${o.data.id}/bookmark`, 'PUT')).status).toBe(200);
  });
  it('handles groups and events', async () => {
    const name = `Group ${a.handle}`;
    expect((await a.api('/admin/communities', 'POST', { name, description: 'd' })).status).toBe(403);
    expect((await admin.api('/admin/communities', 'POST', { name, description: 'd' })).status).toBe(200);
    const g = await db.community.findUniqueOrThrow({ where: { name } });
    expect((await a.api(`/communities/${g.id}/posts`, 'POST', { title: 't', body: 'b' })).status).toBe(403);
    await a.api(`/communities/${g.id}/membership`, 'PUT');
    expect((await a.api(`/communities/${g.id}/posts`, 'POST', { title: 't', body: 'b' })).status).toBe(200);
    expect((await a.api(`/communities/${g.id}/members/${admin.id}`, 'PATCH', { role: 'REMOVE' })).status).toBe(403);
    const e = (await a.api('/events', 'POST', { name: 'Meetup', description: 'd', location: 'Online', startsAt: new Date(Date.now() + 864e5).toISOString() })).data.id;
    expect((await b.api(`/events/${e}/rsvp`, 'PUT')).status).toBe(200);
    expect((await b.api(`/events/${e}`, 'DELETE')).status).toBe(404);
  });
  it('protects admin actions, logs them and ends suspended sessions', async () => {
    expect((await a.api(`/admin/users/${b.id}/suspension`, 'POST', { suspended: true })).status).toBe(403);
    expect((await admin.api(`/admin/users/${b.id}/role`, 'PUT', { role: 'ADMIN' })).status).toBe(403);
    expect((await admin.api(`/admin/users/${c.id}/suspension`, 'POST', { suspended: true })).status).toBe(200);
    expect((await c.api('/connections')).status).toBe(401);
    expect((await new Client().auth('/sign-in/email', { email: c.email, password: PASSWORD })).status).toBe(401);
    expect(await db.auditLog.count({ where: { action: 'user.suspend', targetId: c.id } })).toBe(1);
  });
});

describe('request hardening', () => {
  it('rejects cross-site writes, oversized bodies and bad JSON', async () => {
    expect((await a.raw('/api/v1/posts', 'POST', { body: 'x' }, { origin: 'https://evil.example' })).status).toBe(403);
    expect((await a.api('/posts', 'POST', { body: 'x'.repeat(40_000) })).status).toBe(413);
    expect((await a.api('/posts', 'POST', { body: '' })).status).toBe(400);
  });
  it('sends security headers and keeps API responses uncached', async () => {
    const page = await new Client().raw('/login');
    expect(page.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
    expect(page.headers.get('x-content-type-options')).toBe('nosniff');
    expect((await a.raw('/api/v1/connections')).headers.get('cache-control')).toContain('no-store');
    expect((await new Client().api('/health')).data.status).toBe('ok');
  });
});
