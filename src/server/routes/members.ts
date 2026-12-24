import { z } from 'zod';
import { db } from '../db';
import { bad, conflict, notFound } from '../errors';
import { route } from '../http';
import * as members from '../services/members';
import * as connections from '../services/connections';
import * as safety from '../services/safety';
import { ownedImages } from '../services/feed';
import { storeImage, readLocal, MAX_UPLOAD } from '../storage';
import { httpUrl, opt, text, username } from '@/lib/rules';
import { CAREER_STAGES, GOALS, HELP_AREAS, INTERESTS, SKILLS } from '@/lib/constants';

const pick = (all: string[]) => z.array(z.string()).max(all.length).transform(v => all.filter(x => v.includes(x)));
export const profileBody = z.object({
  name: text(60), username, headline: opt(120), about: opt(1500), currentRole: opt(80), company: opt(80), industry: opt(60), location: opt(60),
  careerStage: z.enum(['', ...CAREER_STAGES] as [string, ...string[]]), interests: pick(INTERESTS), goals: pick(GOALS), canHelp: pick(HELP_AREAS), wantsHelp: pick(HELP_AREAS), skills: pick(SKILLS),
  githubUrl: httpUrl, linkedinUrl: httpUrl, websiteUrl: httpUrl, portfolioUrl: httpUrl, achievements: opt(1000),
  visibility: z.enum(['MEMBERS', 'CONNECTIONS', 'PRIVATE']), connectionPolicy: z.enum(['EVERYONE', 'MUTUALS', 'NOBODY']), messagePolicy: z.enum(['CONNECTIONS', 'NOBODY']),
  searchable: z.boolean(), showLocation: z.boolean(), showCompany: z.boolean(), featureOnLanding: z.boolean(),
  onboardingStep: z.number().int().min(1).max(6), complete: z.boolean(),
}).partial().strict();

async function saveProfile(userId: string, d: z.output<typeof profileBody>) {
  const { name, username: handle, skills, complete, ...profile } = d;
  if (handle && (await db.user.count({ where: { username: handle, id: { not: userId } } }))) throw conflict('That username is taken.');
  await db.$transaction(async tx => {
    if (name || handle) await tx.user.update({ where: { id: userId }, data: { name, username: handle } });
    await tx.profile.upsert({ where: { userId }, update: profile, create: { userId, ...profile } });
    if (skills) {
      await tx.skill.createMany({ data: skills.map(s => ({ name: s })), skipDuplicates: true });
      const rows = await tx.skill.findMany({ where: { name: { in: skills } } });
      await tx.userSkill.deleteMany({ where: { userId } });
      await tx.userSkill.createMany({ data: rows.map(s => ({ userId, skillId: s.id })) });
    }
    if (complete) {
      const u = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      if (!u.username || !u.ageConfirmedAt) throw bad('Choose a username and confirm your age first.');
      await tx.profile.update({ where: { userId }, data: { onboardedAt: new Date() } });
    }
  });
}

const sections = {
  experience: { model: db.experience, body: z.object({ title: text(80), organization: text(80), period: opt(40), description: opt(600) }) },
  education: { model: db.education, body: z.object({ school: text(100), program: opt(100), period: opt(40) }) },
  project: { model: db.project, body: z.object({ title: text(80), description: opt(600), url: httpUrl.default('') }) },
  certification: { model: db.certification, body: z.object({ name: text(100), issuer: opt(80), year: opt(10) }) },
};
const section = (t: string) => {
  const s = sections[t as keyof typeof sections];
  if (!s) throw notFound('That section');
  return s as unknown as { model: any; body: z.ZodType };
};

export default [
  route('PATCH', '/me/profile', 'session', 'Update profile, privacy and onboarding progress', { body: profileBody, run: ({ user, body }) => saveProfile(user.id, body) }),
  route('POST', '/me/age', 'session', 'Confirm age and terms (accounts created with OAuth)', {
    body: z.object({ isAdult: z.literal(true, { error: 'You must be 18 or older to use LaunchpadX.' }), agreeTerms: z.literal(true, { error: 'Accept the terms to continue.' }) }),
    run: ({ user }) => db.user.update({ where: { id: user.id }, data: { ageConfirmedAt: new Date(), termsAt: new Date() } }).then(() => null),
  }),
  route('POST', '/me/sections/:type', 'session', 'Add experience, education, project or certification', {
    body: z.record(z.string(), z.unknown()),
    run: async ({ user, body, params }) => {
      const s = section(params.type);
      if ((await s.model.count({ where: { userId: user.id } })) >= 30) throw bad('You can add up to 30 entries.');
      await s.model.create({ data: { ...(s.body.parse(body) as object), userId: user.id } });
    },
  }),
  route('DELETE', '/me/sections/:type/:id', 'session', 'Remove one of your profile entries', {
    run: async ({ user, params }) => { const { count } = await section(params.type).model.deleteMany({ where: { id: params.id, userId: user.id } }); if (!count) throw notFound(); },
  }),
  route('POST', '/uploads', 'session', 'Upload an image (multipart field "file")', {
    rate: [20, 600],
    run: async ({ user, req }) => {
      if (Number(req.headers.get('content-length') || 0) > MAX_UPLOAD + 10_000) throw bad('Images must be 4 MB or smaller.');
      const file = (await req.formData().catch(() => null))?.get('file');
      if (!(file instanceof File)) throw bad('Choose an image to upload.');
      return { url: await storeImage(user.id, file) };
    },
  }),
  route('POST', '/me/photo', 'session', 'Set your profile or cover image', {
    body: z.object({ url: z.string().max(500), kind: z.enum(['avatar', 'cover']) }),
    run: async ({ user, body }) => {
      await ownedImages(user.id, [body.url]);
      if (body.kind === 'avatar') await db.user.update({ where: { id: user.id }, data: { image: body.url } });
      else await db.profile.update({ where: { userId: user.id }, data: { coverImage: body.url } });
    },
  }),
  route('GET', '/files/:name', 'session', 'Read a locally stored image', {
    run: async ({ params }) => new Response(new Uint8Array(await readLocal(params.name)), { headers: { 'content-type': 'image/webp', 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff' } }),
  }),
  route('GET', '/members', 'member', 'Search members (q, skill, title, industry, stage, location, interest, goal, page)', {
    rate: [60, 60], run: ({ user, query }) => members.search(user, { ...Object.fromEntries(query), page: Number(query.get('page')) || 1 }),
  }),
  route('GET', '/members/:username', 'member', 'Read a profile, limited by its privacy settings', { run: ({ user, params }) => members.profile(user, params.username) }),
  route('GET', '/connections', 'member', 'Your connections and requests', {
    run: async ({ user }) => members.toCards(user, [...(await members.relations(user.id)).keys()]),
  }),
  route('POST', '/connections', 'member', 'Send a connection request', {
    body: z.object({ userId: z.string().max(60), note: opt(300) }), rate: [30, 3600], run: ({ user, body }) => connections.request(user, body.userId, body.note).then(c => ({ id: c.id })),
  }),
  route('POST', '/connections/:id/respond', 'member', 'Accept or decline a request', {
    body: z.object({ accept: z.boolean() }), run: ({ user, params, body }) => connections.respond(user, params.id, body.accept),
  }),
  route('DELETE', '/connections/:id', 'member', 'Cancel a request or remove a connection', { run: ({ user, params }) => connections.remove(user, params.id) }),
  route('POST', '/blocks', 'member', 'Block a member', { body: z.object({ userId: z.string().max(60) }), run: ({ user, body }) => safety.block(user, body.userId) }),
  route('DELETE', '/blocks/:userId', 'member', 'Unblock a member', { run: ({ user, params }) => safety.unblock(user, params.userId).then(() => null) }),
  route('POST', '/reports', 'member', 'Report a member or content', {
    body: z.object({ targetType: z.enum(['USER', 'POST', 'COMMENT', 'OPPORTUNITY', 'COMMUNITY_POST', 'MESSAGE', 'EVENT']), targetId: z.string().max(60), reason: text(500) }),
    rate: [20, 3600], run: ({ user, body }) => safety.report(user, body.targetType, body.targetId, body.reason),
  }),
];
