import { api, page, requireMember, requireRole, notFound, redirect, me } from '@/lib/app';
import Link from 'next/link';
import { ActionButton, ApiForm, FormDialog } from '@/components/client';
import { Empty, Head, Tabs, Tags, Who } from '@/components/ui';
import { HELP_AREAS, SKILLS } from '@/lib/constants';

export default page(async ({ searchParams }) => {
  const u = await requireMember(), q = await searchParams, tab = q.tab || 'mentors';
  const items: [string, string, string][] = [['mentors', '/mentorship', 'Find a mentor'], ['mine', '/mentorship?tab=mine', 'My mentorships'], ['settings', '/mentorship?tab=settings', 'My preferences']];
  let body;
  if (tab === 'settings') {
    const m = await api('/mentorship/profile');
    body = <div className="card"><ApiForm url="/mentorship/profile" method="PUT" submit="Save preferences" fields={[
      { name: 'isMentor', label: 'I want to mentor', type: 'checkbox', value: m?.isMentor, hint: 'Lists you in Find a mentor.' },
      { name: 'seekingMentor', label: "I'm looking for a mentor", type: 'checkbox', value: m?.seekingMentor },
      { name: 'expertise', label: 'Expertise', type: 'checks', options: SKILLS, value: m?.expertise },
      { name: 'areas', label: 'Areas of mentorship', type: 'checks', options: HELP_AREAS, value: m?.areas },
      { name: 'experience', label: 'Your experience', type: 'textarea', value: m?.experience, max: 600 },
      { name: 'availability', label: 'Availability', value: m?.availability, max: 200 },
      { name: 'description', label: 'What mentorship with you looks like', type: 'textarea', value: m?.description, max: 1000 },
    ]} /></div>;
  } else if (tab === 'mine') {
    const { incoming, outgoing, active } = await api('/mentorship/mine');
    body = <div className="stack">
      <h2>Requests for you</h2>{incoming.length ? incoming.map((r: any) => <div key={r.id} className="card stack"><Who user={r.mentee} /><p>{r.message}</p><div className="row"><ActionButton url={`/mentorship/requests/${r.id}/respond`} body={{ accept: true }} className="btn primary">Accept</ActionButton><ActionButton url={`/mentorship/requests/${r.id}/respond`} body={{ accept: false }}>Decline</ActionButton></div></div>) : <Empty>No requests.</Empty>}
      <h2>Active</h2>{active.length ? active.map((r: any) => <div key={r.id} className="card row between"><Who user={r.mentorId === u.id ? r.mentee : r.mentor} sub={r.mentorId === u.id ? 'You mentor her' : 'Your mentor'} /><ActionButton url={`/mentorship/relationships/${r.id}`} method="DELETE" confirm="End this mentorship?">End mentorship</ActionButton></div>) : <Empty>No active mentorships.</Empty>}
      {outgoing.length > 0 && <><h2>Waiting for a reply</h2>{outgoing.map((r: any) => <div key={r.id} className="card"><Who user={r.mentor} sub="Request sent" /></div>)}</>}
    </div>;
  } else {
    const mentors = await api(`/mentorship/mentors?expertise=${encodeURIComponent(q.expertise ?? '')}`);
    body = <>
      <form className="row !flex-nowrap mb-4"><select name="expertise" className="input" aria-label="Expertise" defaultValue={q.expertise ?? ''}><option value="">Any expertise</option>{SKILLS.map(s => <option key={s}>{s}</option>)}</select><button className="btn">Filter</button></form>
      {mentors.length ? <div className="grid-cards">{mentors.map((m: any) => <article key={m.userId} className="card stack">
        <Who user={m.user} sub={m.availability} /><p>{m.description}</p>{m.experience && <p className="meta">{m.experience}</p>}<Tags items={[...m.expertise, ...m.areas]} />
        <div><FormDialog trigger="Request mentorship" title={`Ask ${m.user.name}`} className="btn primary" url="/mentorship/requests" extra={{ mentorId: m.userId }} submit="Send request" done="Request sent" fields={[{ name: 'message', label: 'What would you like help with?', type: 'textarea', required: true, max: 600 }]} /></div>
      </article>)}</div> : <Empty>No mentors match yet. <Link href="/mentorship?tab=settings">Offer to mentor.</Link></Empty>}
    </>;
  }
  return <><Head title="Mentorship" sub="Separate from connections: ask for, or offer, ongoing guidance." /><Tabs active={tab} items={items} />{body}</>;
})
