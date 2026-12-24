import { requireMember } from '@/server/session';
import { feed, type Tab } from '@/server/services/feed';
import { suggestions } from '@/server/services/members';
import { Composer, PostCard } from '@/components/social';
import { ProfileCard } from '@/components/member';
import { Empty, Head, Pager, Tabs } from '@/components/ui';
import { atLeast } from '@/lib/rules';
export const metadata = { title: 'Home' };

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string; page?: string; tag?: string }> }) {
  const u = await requireMember(), q = await searchParams;
  const tab = (['for-you', 'following', 'latest'].includes(q.tab ?? '') ? q.tab : q.tag ? 'latest' : 'for-you') as Tab;
  const { posts, page, more } = await feed(u, { tab, page: Number(q.page), tag: q.tag });
  const people = page === 1 && posts.length < 3 ? await suggestions(u, 3) : [];
  return (
    <>
      <Head title={q.tag ? `#${q.tag}` : 'Home'} />
      <Tabs active={tab} items={[['for-you', '/feed?tab=for-you', 'For you'], ['following', '/feed?tab=following', 'Following'], ['latest', '/feed?tab=latest', 'Latest']]} />
      <Composer admin={atLeast(u.role, 'ADMIN')} />
      <div className="stack">
        {posts.map(p => <PostCard key={p.id} post={p} viewerId={u.id} mod={atLeast(u.role, 'MODERATOR')} />)}
        {!posts.length && <Empty>{tab === 'following' ? 'Posts from your connections appear here.' : 'No posts yet. Write the first one above.'}</Empty>}
      </div>
      <Pager page={page} more={more} base={`/feed?tab=${tab}${q.tag ? `&tag=${encodeURIComponent(q.tag)}` : ''}`} />
      {people.length > 0 && <section className="mt-8"><h2 className="mb-3">People to meet</h2><div className="grid-cards">{people.map(m => <ProfileCard key={m.id} m={m} />)}</div></section>}
    </>
  );
}
