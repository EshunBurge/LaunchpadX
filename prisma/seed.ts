// Development data only. Every account uses an @example.test address and is clearly marked as sample.
import { PrismaClient } from '@prisma/client';
import { hash } from '@node-rs/argon2';
import { SKILLS } from '../src/lib/constants';

const db = new PrismaClient();
export const GROUPS = ['Women in AI', 'Women in Software Engineering', 'Women in Cybersecurity', 'Women in Data Science', 'Women in Product', 'Women Founders', 'Women in UX/UI', 'Computer Science Students'];

async function main() {
  for (const name of GROUPS) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    await db.community.upsert({ where: { slug }, update: {}, create: { slug, name, description: `A place for ${name.replace('Women', 'women')} to ask questions and share work.` } });
  }
  await db.skill.createMany({ data: SKILLS.map(name => ({ name })), skipDuplicates: true });
  if (process.argv.includes('--groups-only')) return;
  if (process.env.NODE_ENV === 'production' || !/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL ?? '')) throw new Error('Sample accounts are only created in a local database. Use --groups-only for production.');
  const password = process.env.SEED_PASSWORD;
  if (!password || password.length < 10) throw new Error('Set SEED_PASSWORD (10+ characters) for the sample accounts.');
  const people = [
    ['amara', 'Amara (sample)', 'Security engineer', ['Cybersecurity', 'Python'], ['Cybersecurity'], ['Code review'], 'SUPERADMIN'],
    ['priya', 'Priya (sample)', 'Computer science student', ['Web development', 'JavaScript'], ['Web'], [], 'USER'],
    ['mei', 'Mei (sample)', 'Data scientist', ['Data science', 'Python'], ['AI', 'Data'], ['Career advice'], 'USER'],
  ] as const;
  for (const [username, name, headline, skills, interests, canHelp, role] of people) {
    const email = `${username}@example.test`;
    if (await db.user.findUnique({ where: { email } })) continue;
    const u = await db.user.create({ data: { email, name, username, role, emailVerified: true, ageConfirmedAt: new Date(), termsAt: new Date(),
      profile: { create: { headline, interests: [...interests], canHelp: [...canHelp], onboardedAt: new Date(), careerStage: 'Early career' } } } });
    await db.account.create({ data: { userId: u.id, providerId: 'credential', accountId: u.id, password: await hash(password) } });
    for (const s of skills) await db.userSkill.create({ data: { user: { connect: { id: u.id } }, skill: { connect: { name: s } } } });
  }
}
main().finally(() => db.$disconnect());
