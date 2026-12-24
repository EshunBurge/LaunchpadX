import { api, page, requireMember, requireRole, notFound, redirect, me } from '@/lib/app';
import { PostCard } from '@/components/social';
import { atLeast } from '@/lib/rules';

export default page(async ({ params }) => {
  const u = await requireMember();
  const post = await api(`/posts/${(await params).id}`);
  return <PostCard post={post} viewerId={u.id} mod={atLeast(u.role, 'MODERATOR')} />;
})
