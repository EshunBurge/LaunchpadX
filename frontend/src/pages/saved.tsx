import { api, page, requireMember, requireRole, notFound, redirect, me } from '@/lib/app';
import Link from 'next/link';
import { PostCard } from '@/components/social';
import { ProfileCard } from '@/components/member';
import { EventCard } from '@/components/event';
import { ActionButton } from '@/components/client';
import { Empty, Head, Pager, Tabs } from '@/components/ui';
import { atLeast } from '@/lib/rules';

export default page(async ({ searchParams }) => {
  const u = await requireMember(), q = await searchParams, tab = q.tab || 'posts';
  let body: React.ReactNode;
  if (tab === 'posts') {
    const r = await api(`/saved/posts?page=${Number(q.page) || 1}`);
    body = r.posts.length ? <div className="stack">{r.posts.map((p: any) => <PostCard key={p.id} post={p} viewerId={u.id} mod={atLeast(u.role, 'MODERATOR')} />)}<Pager page={r.page} more={r.more} base="/saved?tab=posts" /></div> : null;
  } else if (tab === 'opportunities') {
    const rows = await api('/saved/opportunities');
    body = rows.length ? <div className="stack">{rows.map(({ opportunity: o }: any) => <div key={o.id} className="card row between"><div><Link href={`/opportunities/${o.id}`} className="font-semibold">{o.title}</Link><p className="meta">{o.organization}</p></div><ActionButton url={`/opportunities/${o.id}/bookmark`} method="DELETE">Remove</ActionButton></div>)}</div> : null;
  } else if (tab === 'profiles') {
    const cards = await api('/saved/profiles');
    body = cards.length ? <div className="grid-cards">{cards.map((m: any) => <div key={m.id} className="stack"><ProfileCard m={m} /><ActionButton url={`/bookmarks/profile/${m.id}`} method="DELETE">Remove from saved</ActionButton></div>)}</div> : null;
  } else {
    const rows = await api('/saved/events');
    body = rows.length ? <div className="stack">{rows.map((e: any) => <EventCard key={e.id} e={e} viewerId={u.id} />)}</div> : null;
  }
  return <><Head title="Saved" /><Tabs active={tab} items={['posts', 'opportunities', 'profiles', 'events'].map(t => [t, `/saved?tab=${t}`, t[0].toUpperCase() + t.slice(1)] as [string, string, string])} />{body ?? <Empty>Nothing saved here yet.</Empty>}</>;
})
