import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { hash, verify } from '@node-rs/argon2';
import { db } from './db';
import { env, rateLimitOff } from './env';
import { sendEmail } from './email';
import { deleteUserImages } from './storage';
import { username as usernameRule } from '@/lib/rules';
import { CAREER_STAGES, INTERESTS } from '@/lib/constants';

const oauth = (id?: string, secret?: string) => (id && secret ? { clientId: id, clientSecret: secret } : undefined);
const github = oauth(process.env.GITHUB_CLIENT_ID, process.env.GITHUB_CLIENT_SECRET);
const google = oauth(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET);
export const oauthProviders = [github && 'github', google && 'google'].filter(Boolean) as ('github' | 'google')[];

export const auth = betterAuth({
  appName: 'LaunchpadX',
  baseURL: env.url,
  secret: process.env.BETTER_AUTH_SECRET,
  database: prismaAdapter(db, { provider: 'postgresql' }),
  socialProviders: { ...(github && { github }), ...(google && { google }) },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    revokeSessionsOnPasswordReset: true,
    password: { hash: p => hash(p), verify: ({ hash: h, password }) => verify(h, password) },
    sendResetPassword: async ({ user, url }) => sendEmail(user.email, 'Reset your LaunchpadX password', `Reset your password: ${url}\n\nThis link expires in one hour. If you didn't ask for it, ignore this email.`),
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => sendEmail(user.email, 'Verify your email for LaunchpadX', `Confirm your email address: ${url}`),
  },
  user: {
    changeEmail: { enabled: true },
    deleteUser: { enabled: true, beforeDelete: async user => deleteUserImages(user.id) },
    additionalFields: {
      username: { type: 'string', required: false, input: true },
    },
  },
  session: { expiresIn: 60 * 60 * 24 * 14, updateAge: 60 * 60 * 24 },
  rateLimit: {
    enabled: !rateLimitOff,
    storage: 'database',
    modelName: 'rateLimit',
    window: 60,
    max: 100,
    customRules: {
      '/sign-in/email': { window: 60, max: 5 },
      '/sign-up/email': { window: 600, max: 5 },
      '/request-password-reset': { window: 600, max: 3 },
      '/send-verification-email': { window: 600, max: 3 },
    },
  },
  hooks: {
    before: createAuthMiddleware(async ctx => {
      // Profile changes go through the validated /api/v1 endpoints only.
      if (ctx.path === '/update-user') throw new APIError('FORBIDDEN', { message: 'Edit your details from your profile.' });
      if (ctx.path !== '/sign-up/email') return;
      const b = ctx.body ?? {};
      if (b.agreeTerms !== true || b.isAdult !== true)
        throw new APIError('BAD_REQUEST', { message: 'You must be 18 or older and accept the terms and privacy policy.' });
      if (typeof b.name !== 'string' || !b.name.trim() || b.name.length > 60) throw new APIError('BAD_REQUEST', { message: 'Enter your name, up to 60 characters.' });
      const u = usernameRule.safeParse(b.username);
      if (!u.success) throw new APIError('BAD_REQUEST', { message: u.error.issues[0].message });
      if (await db.user.findUnique({ where: { username: u.data } }))
        throw new APIError('UNPROCESSABLE_ENTITY', { message: 'That username is taken.' });
      b.username = u.data;
    }),
  },
  databaseHooks: {
    session: {
      create: {
        before: async session => {
          const u = await db.user.findUnique({ where: { id: session.userId } });
          if (u?.suspendedAt) throw new APIError('UNAUTHORIZED', { message: 'This account is suspended.' });
          // The owner named in ADMIN_EMAIL becomes superadmin, only after proving they control that address.
          const owner = process.env.ADMIN_EMAIL?.trim().toLowerCase();
          if (u && owner && u.emailVerified && u.email.toLowerCase() === owner && u.role !== 'SUPERADMIN') {
            await db.user.update({ where: { id: u.id }, data: { role: 'SUPERADMIN' } });
            await db.auditLog.create({ data: { action: 'user.role.owner', targetId: u.id, detail: 'SUPERADMIN' } });
          }
        },
      },
    },
    user: {
      create: {
        after: async (user, ctx) => {
          const b = ctx?.body ?? {};
          const signup = ctx?.path === '/sign-up/email';
          if (signup) await db.user.update({ where: { id: user.id }, data: { ageConfirmedAt: new Date(), termsAt: new Date() } });
          await db.profile.create({
            data: {
              userId: user.id,
              careerStage: CAREER_STAGES.includes(b.careerStage) ? b.careerStage : '',
              interests: Array.isArray(b.interests) ? INTERESTS.filter(i => b.interests.includes(i)) : [],
            },
          });
        },
      },
    },
  },
  plugins: [nextCookies()],
});
