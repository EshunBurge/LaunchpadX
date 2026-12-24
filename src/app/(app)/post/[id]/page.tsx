import { notFound } from 'next/navigation';
import { requireMember } from '@/server/session';
import { feed } from '@/server/services/feed';
import { PostCard } from '@/components/social';
import { atLeast } from '@/lib/rules';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireMember();
  const { posts } = await feed(u, { id: (await params).id });
  if (!posts[0]) notFound();
  return <PostCard post={posts[0]} viewerId={u.id} mod={atLeast(u.role, 'MODERATOR')} />;
}
