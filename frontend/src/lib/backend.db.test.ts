// @vitest-environment node
// Runs the data layer against schema.sql on a real PostgreSQL + PostgREST: see supabase/test/run.sh
import { PostgrestClient } from '@supabase/postgrest-js'
import { createHmac } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { api } from './backend'
import { useClient } from './supabase'

const url = import.meta.env.VITE_TEST_API as string | undefined
const ids = { boss: '11111111-1111-1111-1111-111111111111', ana: '22222222-2222-2222-2222-222222222222', ben: '33333333-3333-3333-3333-333333333333', cat: '44444444-4444-4444-4444-444444444444' }
type Who = keyof typeof ids
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')
function client(who?: Who) {
  const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ role: 'authenticated', sub: ids[who!] })}`
  const jwt = `${body}.${createHmac('sha256', 'test-secret-test-secret-test-secret-000').update(body).digest('base64url')}`
  return new PostgrestClient(url!, { headers: who ? { Authorization: `Bearer ${jwt}` } : {} })
}
const as = (who: Who) => {
  const pg = client(who)
  useClient({ rpc: pg.rpc.bind(pg), storage: { from: () => ({ createSignedUrls: async (p: string[]) => ({ data: p.map((path) => ({ path, signedUrl: `signed:${path}` })) }) }) } } as never)
}
const call = <T = any>(who: Who, path: string, method = 'GET', body?: unknown) => { as(who); return api<T>(path, method, body) }
const status = (p: Promise<unknown>) => p.then(() => 200, (e) => e.status as number)
const find = (who: Who, name: string) => call(who, `/members/${name}`)

describe.skipIf(!url)('LaunchpadX database', () => {
  it('keeps the tables out of reach and asks visitors to sign in', async () => {
    const pg = client('ana')
    expect((await pg.from('members').select()).error).toBeTruthy()
    expect((await pg.schema('lpx').from('members').select()).error).toBeTruthy()
    expect((await pg.rpc('api', { p_method: 'GET', p_path: 'me', q: {}, b: {} })).error).toBeTruthy()
    expect((await client().rpc('lpx_api', { p_method: 'GET', p_path: 'me', p_query: {}, p_body: {} })).error).toBeTruthy()
    expect((await client().rpc('lpx_featured')).data).toEqual([])
  })

  it('onboards members before they can look around', async () => {
    const me = await call('ana', '/me')
    expect(me).toMatchObject({ username: 'ana', role: 'USER', onboarded: false })
    expect(await status(call('ana', '/posts'))).toBe(403)
    for (const who of ['boss', 'ana', 'ben', 'cat'] as Who[]) {
      await call(who, '/me')
      await call(who, '/me/profile', 'PATCH', { headline: `${who} builds`, location: 'Tampa', company: 'Secret Co', skills: ['Python'], interests: ['AI'], complete: true, role: 'SUPERADMIN' })
    }
    expect((await call('ana', '/me')).role).toBe('USER')
    expect((await call('ana', '/onboarding')).people.length).toBeGreaterThan(0)
  })

  it('follows profile visibility and hidden fields', async () => {
    expect((await find('ben', 'ana')).details.headline).toBe('ana builds')
    await call('ana', '/me/profile', 'PATCH', { showLocation: false, showCompany: false, visibility: 'CONNECTIONS' })
    const hidden = await find('ben', 'ana')
    expect(hidden.full).toBe(false)
    expect(hidden.details).toBeNull()
    expect(hidden.card).toMatchObject({ headline: '', location: '', skills: [] })
    expect((await call('ben', '/members?location=tampa')).people.map((p: any) => p.username)).not.toContain('ana')
    await call('ana', '/me/profile', 'PATCH', { visibility: 'MEMBERS' })
    const open = await find('ben', 'ana')
    expect(open.details.location).toBe('')
    expect(open.details.company).toBe('')
  })

  it('shares posts only with people allowed to see the author', async () => {
    const img = `lpx:${ids.ana}/a-1.webp`
    await call('ana', '/posts', 'POST', { body: 'hello #Robots @ben', images: [img] })
    expect(await status(call('ben', '/posts', 'POST', { body: 'steal', images: [img] }))).toBe(400)
    expect(await status(call('ben', '/posts', 'POST', { type: 'ANNOUNCEMENT', body: 'x' }))).toBe(403)
    const [post] = (await call('ben', '/posts?tag=robots')).posts
    expect(post.images[0].url).toBe(`signed:${ids.ana}/a-1.webp`)
    await call('ben', `/posts/${post.id}/like`, 'PUT')
    await call('ben', `/posts/${post.id}/comments`, 'POST', { body: 'nice' })
    await call('ben', `/bookmarks/post/${post.id}`, 'PUT')
    expect((await call('ben', `/posts/${post.id}`))._count).toEqual({ likes: 1, comments: 1 })
    expect((await call('ben', '/saved/posts')).posts).toHaveLength(1)
    expect((await call('ana', '/notifications')).map((n: any) => n.type).sort()).toEqual(['COMMENT', 'LIKE'])
    expect(await status(call('ben', `/posts/${post.id}`, 'PATCH', { body: 'changed' }))).toBe(404)
    expect(await status(call('ben', `/posts/${post.id}`, 'DELETE'))).toBe(404)
    await call('ana', '/me/profile', 'PATCH', { visibility: 'PRIVATE' })
    expect(await status(call('ben', `/posts/${post.id}`))).toBe(404)
    expect((await call('ben', '/saved/posts')).posts).toHaveLength(0)
    await call('ana', '/me/profile', 'PATCH', { visibility: 'MEMBERS' })
  })

  it('lets only connections message, and hides conversations from others', async () => {
    expect(await status(call('ana', '/conversations', 'POST', { userId: ids.ben }))).toBe(403)
    const request = await call('ana', '/connections', 'POST', { userId: ids.ben, note: 'hi' })
    expect(await status(call('cat', `/connections/${request.id}/respond`, 'POST', { accept: true }))).toBe(404)
    await call('ben', `/connections/${request.id}/respond`, 'POST', { accept: true })
    expect((await call('ana', '/connections'))[0]).toMatchObject({ username: 'ben', relation: 'connected' })
    const chat = await call('ana', '/conversations', 'POST', { userId: ids.ben })
    await call('ana', `/conversations/${chat.id}/messages`, 'POST', { body: 'private words' })
    expect((await call('ben', '/conversations'))[0]).toMatchObject({ last: 'private words', unread: true })
    const [message] = (await call('ben', `/conversations/${chat.id}/messages`)).messages
    expect((await call('ben', `/conversations/${chat.id}`)).other.username).toBe('ana')
    expect(await status(call('cat', `/conversations/${chat.id}/messages`))).toBe(404)
    expect(await status(call('boss', `/conversations/${chat.id}/messages`))).toBe(404)
    expect(await status(call('cat', '/reports', 'POST', { targetType: 'MESSAGE', targetId: message.id, reason: 'peek' }))).toBe(404)
    await call('ben', '/reports', 'POST', { targetType: 'MESSAGE', targetId: message.id, reason: 'rude' })
    await call('ana', '/me/profile', 'PATCH', { connectionPolicy: 'MUTUALS' })
    expect(await status(call('cat', '/connections', 'POST', { userId: ids.ana }))).toBe(403)
  })

  it('cuts both directions when someone blocks', async () => {
    await call('ana', '/blocks', 'POST', { userId: ids.ben })
    expect(await status(find('ben', 'ana'))).toBe(404)
    expect((await call('ben', '/connections'))).toEqual([])
    expect((await call('ben', '/conversations'))).toEqual([])
    expect((await call('ben', '/posts')).posts).toEqual([])
    expect((await call('ana', '/settings')).blocks).toHaveLength(1)
    await call('ana', `/blocks/${ids.ben}`, 'DELETE')
  })

  it('runs groups, events, listings and mentorship', async () => {
    const [group] = await call('ana', '/communities')
    await call('ana', `/communities/${group.id}/membership`, 'PUT')
    await call('ana', `/communities/${group.id}/posts`, 'POST', { title: 'Hi', body: 'All' })
    expect((await call('ana', `/communities/${group.slug}`)).posts[0].author.name).toBe('Ana')
    expect((await call('ana', '/communities'))[0]._count.members).toBe(1)

    await call('ana', '/events', 'POST', { name: 'Meetup', description: 'Talk', startsAt: new Date(Date.now() + 864e5).toISOString(), location: 'Library' })
    const [event] = await call('ben', '/events')
    await call('ben', `/events/${event.id}/rsvp`, 'PUT')
    await call('ben', `/bookmarks/event/${event.id}`, 'PUT')
    expect((await call('ben', '/saved/events'))[0]._count.rsvps).toBe(1)
    expect(await status(call('ben', `/events/${event.id}`, 'DELETE'))).toBe(404)

    const listing = await call('ana', '/opportunities', 'POST', { title: 'Intern', organization: 'Org', description: 'Build', category: 'INTERNSHIP', applyUrl: 'https://example.com' })
    expect(listing.status).toBe('PENDING')
    expect(await status(call('ben', `/opportunities/${listing.id}`))).toBe(404)
    expect(await status(call('ana', `/admin/opportunities/${listing.id}`, 'POST', { status: 'APPROVED' }))).toBeGreaterThanOrEqual(400)

    await call('ben', '/mentorship/profile', 'PUT', { isMentor: true, expertise: ['Python'] })
    await call('ana', '/me/profile', 'PATCH', { connectionPolicy: 'EVERYONE' })
    expect((await call('ana', '/mentorship/mentors'))[0].user.username).toBe('ben')
    await call('ana', '/mentorship/requests', 'POST', { mentorId: ids.ben, message: 'please' })
    const { incoming } = await call('ben', '/mentorship/mine')
    await call('ben', `/mentorship/requests/${incoming[0].id}/respond`, 'POST', { accept: true })
    expect((await call('ana', '/mentorship/mine')).active).toHaveLength(1)
    expect((await call('ana', '/mentorship/profile'))).toBeNull()
  })

  it('keeps staff pages for staff', async () => {
    for (const path of ['/admin/reports', '/admin/users', '/admin/overview']) expect(await status(call('ana', path))).toBe(403)
    expect(await status(call('ana', `/admin/users/${ids.ben}/role`, 'PUT', { role: 'ADMIN' }))).toBe(403)
  })

  it('stores profile sections and removes everything on request', async () => {
    await call('cat', '/me/sections/experience', 'POST', { title: 'Dev', organization: 'Lab' })
    const { experience } = await call('cat', '/me/sections')
    expect(await status(call('ben', `/me/sections/experience/${experience[0].id}`, 'DELETE'))).toBe(404)
    await call('cat', '/posts', 'POST', { body: 'bye' })
    await call('cat', '/me', 'DELETE')
    expect(await status(find('ben', 'cat'))).toBe(404)
    expect((await call('ben', '/posts')).posts.map((p: any) => p.body)).not.toContain('bye')
  })
})
