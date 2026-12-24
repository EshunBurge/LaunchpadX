import { redirect } from 'next/navigation';
import { Onboarding } from '@/components/onboarding';
import { ProfileCard } from '@/components/member';
import { Brand } from '@/components/brand';
import { Empty } from '@/components/ui';
import { currentUser, isOnboarded } from '@/server/session';
import { db } from '@/server/db';
import { profileFields } from '@/server/fields';
import { suggestions } from '@/server/services/members';

export const metadata = { title: 'Set up your profile' };
export default async function Page() {
  const u = await currentUser();
  if (!u) redirect('/login');
  if (isOnboarded(u)) redirect('/feed');
  const skills = (await db.userSkill.findMany({ where: { userId: u.id }, include: { skill: true } })).map(s => s.skill.name);
  const f = profileFields(u, skills);
  const people = u.username && u.ageConfirmedAt ? await suggestions(u, 4) : [];
  return (
    <main className="max-w-2xl mx-auto px-4 py-8 stack">
      <Brand />
      <Onboarding start={u.profile!.onboardingStep} needsAge={!u.ageConfirmedAt}
        steps={[{ title: 'The basics', fields: f.basic }, { title: 'Your work', fields: f.work }, { title: 'Skills and interests', fields: f.skills }, { title: 'How you want to network', fields: f.networking }]}
        suggestions={people.length ? <><p className="meta">Connecting is available once you finish.</p><div className="grid-cards">{people.map(m => <div key={m.id} className="card"><p className="why">{m.why || 'New to you'}</p><p className="font-semibold mt-2">{m.name}</p><p className="meta">{m.headline}</p></div>)}</div></> : <Empty>No suggestions yet. You're one of the first here.</Empty>} />
    </main>
  );
}
