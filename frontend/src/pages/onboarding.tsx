import { profileFields } from '@/lib/fields';
import { api, page, requireMember, requireRole, notFound, redirect, me } from '@/lib/app';
import { Onboarding } from '@/components/onboarding';
import { ProfileCard } from '@/components/member';
import { Brand } from '@/components/brand';
import { Empty } from '@/components/ui';

export default page(async () => {
  const u = await me();
  if (!u) redirect('/login');
  if (u.onboarded) redirect('/feed');
  const f = profileFields(u, u.profile.skills);
  const people = u.username && u.ageConfirmedAt ? (await api('/onboarding')).people : [];
  return (
    <main className="max-w-2xl mx-auto px-4 py-8 stack">
      <Brand />
      <Onboarding start={u.profile.onboardingStep} needsAge={!u.ageConfirmedAt}
        steps={[{ title: 'The basics', fields: f.basic }, { title: 'Your work', fields: f.work }, { title: 'Skills and interests', fields: f.skills }, { title: 'How you want to network', fields: f.networking }]}
        suggestions={people.length ? <><p className="meta">Connecting is available once you finish.</p><div className="grid-cards">{people.map((m: any) => <div key={m.id} className="card"><p className="why">{m.why || 'New to you'}</p><p className="font-semibold mt-2">{m.name}</p><p className="meta">{m.headline}</p></div>)}</div></> : <Empty>No suggestions yet. You're one of the first here.</Empty>} />
    </main>
  );
})
