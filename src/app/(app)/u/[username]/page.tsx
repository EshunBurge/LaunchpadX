import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireMember } from '@/server/session';
import { profile } from '@/server/services/members';
import { feed } from '@/server/services/feed';
import { ConnectActions } from '@/components/member';
import { PostCard } from '@/components/social';
import { ActionButton, Report } from '@/components/client';
import { Avatar, Tags } from '@/components/ui';
import { atLeast } from '@/lib/rules';

export default async function Page({ params }: { params: Promise<{ username: string }> }) {
  const u = await requireMember();
  const p = await profile(u, (await params).username).catch(() => null);
  if (!p) notFound();
  const d = p.details;
  const posts = (await feed(u, { authorId: p.id })).posts;
  const section = (title: string, rows: { id: string; h: string; s: string; t?: string; url?: string }[]) => rows.length > 0 && (
    <section className="card"><h2 className="mb-2">{title}</h2><ul className="stack">{rows.map(r => <li key={r.id}><h3>{r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer nofollow">{r.h}</a> : r.h}</h3><p className="meta">{r.s}</p>{r.t && <p className="whitespace-pre-wrap">{r.t}</p>}</li>)}</ul></section>
  );
  const links = d ? [['GitHub', d.githubUrl], ['LinkedIn', d.linkedinUrl], ['Website', d.websiteUrl], ['Portfolio', d.portfolioUrl]].filter(l => l[1]) : [];
  return (
    <div className="stack">
      <section className="card !p-0 overflow-hidden">
        <div className="h-28 bg-[var(--brand)]">{d?.coverImage && /* eslint-disable-next-line @next/next/no-img-element */ <img src={d.coverImage} alt="" className="h-28 w-full object-cover" />}</div>
        <div className="p-5 stack">
          <div className="-mt-14"><Avatar name={p.name} image={p.image} size={88} /></div>
          <div><h1>{p.name}</h1><p className="meta">@{p.username}</p>{d && <><p>{d.headline}</p><p className="meta">{[d.currentRole, d.company, d.location, d.careerStage].filter(Boolean).join(', ')}</p></>}</div>
          {p.card?.why && <p className="why">{p.card.why}</p>}
          <div className="row">
            {p.self ? <Link className="btn primary" href="/profile/edit">Edit profile</Link> : <>
              <ConnectActions m={p.card!} />
              <ActionButton url={`/bookmarks/profile/${p.id}`} method={p.saved ? 'DELETE' : 'PUT'} pressed={p.saved}>{p.saved ? 'Saved' : 'Save profile'}</ActionButton>
              <Report type="USER" id={p.id} />
              <ActionButton url="/blocks" body={{ userId: p.id }} confirm={`Block ${p.name}? Neither of you will see the other, and any connection is removed.`} redirect="/discover" className="btn quiet danger">Block</ActionButton>
            </>}
          </div>
        </div>
      </section>
      {!d && <p className="card">{p.name} shares her full profile only with {p.card ? 'people she has chosen' : 'herself'}.</p>}
      {d && <>
        {d.about && <section className="card"><h2>About</h2><p className="whitespace-pre-wrap">{d.about}</p></section>}
        {(d.skills.length > 0 || d.interests.length > 0) && <section className="card stack"><h2>Skills</h2><Tags items={d.skills} />{d.interests.length > 0 && <><h3>Interests</h3><Tags items={d.interests} /></>}</section>}
        {(d.goals.length > 0 || d.canHelp.length > 0 || d.wantsHelp.length > 0) && <section className="card stack"><h2>Networking</h2>{[['Looking for', d.goals], ['Can help with', d.canHelp], ['Wants mentorship in', d.wantsHelp]].map(([t, l]) => (l as string[]).length > 0 && <div key={t as string}><h3 className="mb-1">{t as string}</h3><Tags items={l as string[]} /></div>)}</section>}
        {section('Experience', d.experiences.map(x => ({ id: x.id, h: x.title, s: [x.organization, x.period].filter(Boolean).join(', '), t: x.description })))}
        {section('Education', d.education.map(x => ({ id: x.id, h: x.school, s: [x.program, x.period].filter(Boolean).join(', ') })))}
        {section('Projects', d.projects.map(x => ({ id: x.id, h: x.title, s: '', t: x.description, url: x.url })))}
        {section('Certifications', d.certifications.map(x => ({ id: x.id, h: x.name, s: [x.issuer, x.year].filter(Boolean).join(', ') })))}
        {d.achievements && <section className="card"><h2>Achievements</h2><p className="whitespace-pre-wrap">{d.achievements}</p></section>}
        {links.length > 0 && <section className="card"><h2 className="mb-2">Links</h2><div className="row">{links.map(([t, url]) => <a key={t} className="btn" href={url} target="_blank" rel="noopener noreferrer nofollow">{t}</a>)}</div></section>}
      </>}
      {posts.length > 0 && <><h2>Posts</h2>{posts.map(x => <PostCard key={x.id} post={x} viewerId={u.id} mod={atLeast(u.role, 'MODERATOR')} />)}</>}
    </div>
  );
}
