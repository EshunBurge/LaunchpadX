import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PublicShell } from '@/components/public';
import { Avatar } from '@/components/ui';
import { currentUser } from '@/server/session';
import { db } from '@/server/db';

export default async function Landing() {
  if (await currentUser()) redirect('/feed');
  // Only members who opted in are shown publicly. With none, clearly labelled examples are used.
  const real = await db.user.findMany({ where: { suspendedAt: null, profile: { is: { featureOnLanding: true, visibility: 'MEMBERS', onboardedAt: { not: null } } } }, include: { profile: true }, take: 3 });
  const featured = real.length ? real.map(u => ({ name: u.name, headline: u.profile!.headline, image: null as string | null })) : [
    { name: 'Sample Member A', headline: 'Security analyst who mentors beginners', image: null },
    { name: 'Sample Member B', headline: 'CS student looking for project partners', image: null },
    { name: 'Sample Member C', headline: 'Founder building accessibility tools', image: null },
  ];
  const block = (title: string, items: [string, string][]) => (
    <section className="mt-14"><h2 className="mb-4">{title}</h2><div className="grid-cards">{items.map(([h, p]) => <div key={h} className="card"><h3>{h}</h3><p className="meta">{p}</p></div>)}</div></section>
  );
  return (
    <PublicShell>
      <section className="rounded-2xl bg-[var(--brand)] text-[var(--on-brand)] px-6 py-12 sm:px-12 sm:py-16">
        <h1 className="!text-4xl sm:!text-6xl max-w-[14ch]">Your Network. Your Next Opportunity.</h1>
        <p className="mt-4 max-w-[52ch]">LaunchpadX is where women in tech connect, collaborate and grow. Find people who share your skills or goals, see why you match, and start the conversation.</p>
        <div className="row mt-6"><Link className="btn" href="/register">Join LaunchpadX</Link><a className="btn !bg-transparent !text-[var(--on-brand)]" href="#community">Explore the community</a></div>
      </section>
      {block('What you get', [['Matches with a reason', 'Every suggestion says why you might want to meet.'], ['Real conversations', 'Message the people you connect with. You control who can reach you.'], ['Room to grow', 'Mentors, groups, events and opportunities in one place.']])}
      <section className="mt-14"><h2 className="mb-4">How it works</h2><ol className="grid-cards">{['Create your profile and say what you want: a mentor, a teammate or a job lead.', 'Meet suggested members and send a short note with your request.', 'Message, join groups, and save opportunities and events.'].map((s, i) => <li key={s} className="card"><strong>Step {i + 1}</strong><p>{s}</p></li>)}</ol></section>
      <section className="mt-14 scroll-mt-4" id="community"><h2>Community members</h2><p className="meta mb-4">{real.length ? 'Members who chose to appear here.' : 'Sample profiles for illustration. These are not real members.'}</p>
        <div className="grid-cards">{featured.map(f => <div key={f.name} className="card row !flex-nowrap"><Avatar name={f.name} /><div><h3>{f.name}</h3><p className="meta">{f.headline}</p></div></div>)}</div></section>
      {block('Mentorship', [['Find a mentor', 'Browse mentors by expertise and send a request with what you need help with.'], ['Be a mentor', 'Set your areas and availability, and accept only the requests you have time for.']])}
      {block('Career opportunities', [['Internships and jobs', 'Listings from members, reviewed by moderators before they appear.'], ['Scholarships, hackathons and events', 'Save what interests you and apply on the organizer’s site.']])}
      {block('What we hope members will say (sample quotes, not real testimonials)', [['“I found a teammate for my first hackathon.”', 'Sample: a student'], ['“My mentor helped me prepare for interviews.”', 'Sample: an early-career developer']])}
      <section className="mt-14 stack"><h2>Questions</h2>{[
        ['Who is LaunchpadX for?', 'Women working, studying or breaking into technology, plus the mentors who support them.'],
        ['Is there an age limit?', 'Yes. Members must be 18 or older.'],
        ['Who can see my profile?', 'You choose: all members, only your connections, or nobody. Profiles are never shown to the public unless you opt in to being featured.'],
        ['How do I deal with someone unwelcome?', 'Block them to cut off contact, and report them so moderators can act.'],
      ].map(([q, a]) => <details key={q} className="card"><summary className="font-semibold cursor-pointer">{q}</summary><p className="mt-2">{a}</p></details>)}</section>
    </PublicShell>
  );
}
