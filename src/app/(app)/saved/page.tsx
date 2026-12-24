import Link from 'next/link';
import { requireMember } from '@/server/session';
import { db } from '@/server/db';
import { feed } from '@/server/services/feed';
import { toCards } from '@/server/services/members';
import { blockedIds } from '@/server/services/shared';
import { PostCard } from '@/components/social';
import { ProfileCard } from '@/components/member';
import { EventCard } from '@/components/event';
import { ActionButton } from '@/components/client';
import { Empty, Head, Pager, Tabs } from '@/components/ui';
import { atLeast } from '@/lib/rules';
export const metadata = { title: 'Saved' };

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string; page?: string }> }) {
  const u = await requireMember(), q = await searchParams, tab = q.tab || 'posts', hidden = await blockedIds(u.id);
  let body: React.ReactNode;
  if (tab === 'posts') {
    const r = await feed(u, { saved: true, page: Number(q.page) });
    body = r.posts.length ? <div className="stack">{r.posts.map(p => <PostCard key={p.id} post={p} viewerId={u.id} mod={atLeast(u.role, 'MODERATOR')} />)}<Pager page={r.page} more={r.more} base="/saved?tab=posts" /></div> : null;
  } else if (tab === 'opportunities') {
    const rows = await db.opportunityBookmark.findMany({ where: { userId: u.id, opportunity: { status: 'APPROVED', authorId: { notIn: hidden } } }, include: { opportunity: true }, orderBy: { createdAt: 'desc' } });
    body = rows.length ? <div className="stack">{rows.map(({ opportunity: o }) => <div key={o.id} className="card row between"><div><Link href={`/opportunities/${o.id}`} className="font-semibold">{o.title}</Link><p className="meta">{o.organization}</p></div><ActionButton url={`/opportunities/${o.id}/bookmark`} method="DELETE">Remove</ActionButton></div>)}</div> : null;
  } else if (tab === 'profiles') {
    const rows = await db.bookmark.findMany({ where: { userId: u.id, profileUserId: { not: null } }, orderBy: { createdAt: 'desc' } });
    const cards = await toCards(u, rows.map(r => r.profileUserId!));
    body = cards.length ? <div className="grid-cards">{cards.map(m => <div key={m.id} className="stack"><ProfileCard m={m} /><ActionButton url={`/bookmarks/profile/${m.id}`} method="DELETE">Remove from saved</ActionButton></div>)}</div> : null;
  } else {
    const rows = await db.event.findMany({ where: { removedAt: null, organizerId: { notIn: hidden }, bookmarks: { some: { userId: u.id } } }, include: { organizer: true, rsvps: { where: { userId: u.id } }, bookmarks: { where: { userId: u.id } }, _count: { select: { rsvps: true } } }, orderBy: { startsAt: 'asc' } });
    body = rows.length ? <div className="stack">{rows.map(e => <EventCard key={e.id} e={e} viewerId={u.id} />)}</div> : null;
  }
  return <><Head title="Saved" /><Tabs active={tab} items={['posts', 'opportunities', 'profiles', 'events'].map(t => [t, `/saved?tab=${t}`, t[0].toUpperCase() + t.slice(1)] as [string, string, string])} />{body ?? <Empty>Nothing saved here yet.</Empty>}</>;
}
