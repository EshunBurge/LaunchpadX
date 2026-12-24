import type { PostType, Prisma } from '@prisma/client';
import { db } from '../db';
import { bad, forbidden, notFound } from '../errors';
import { atLeast, hashtags, mentions } from '@/lib/rules';
import { audit, blockedIds, connectionIds, notify } from './shared';
import type { Viewer } from '../session';

/** Posts follow their author's profile visibility. */
async function visible(me: Viewer): Promise<Prisma.PostWhereInput> {
  const [hidden, mine] = await Promise.all([blockedIds(me.id), connectionIds(me.id)]);
  return {
    removedAt: null, authorId: { notIn: hidden },
    author: { suspendedAt: null },
    OR: [{ authorId: me.id }, { author: { profile: { is: { visibility: 'MEMBERS' } } } }, { authorId: { in: mine }, author: { profile: { is: { visibility: 'CONNECTIONS' } } } }],
  };
}
export async function findVisible(me: Viewer, id: string) {
  const post = await db.post.findFirst({ where: { AND: [{ id }, await visible(me)] } });
  if (!post) throw notFound('That post');
  return post;
}
const author = { select: { id: true, name: true, username: true, image: true } } as const;
export const FEED_PAGE = 10;
export type Tab = 'for-you' | 'following' | 'latest';

export async function feed(me: Viewer, opts: { tab?: Tab; page?: number; tag?: string; id?: string; authorId?: string; saved?: boolean }) {
  const [base, hidden, mine] = await Promise.all([visible(me), blockedIds(me.id), connectionIds(me.id)]);
  const and: Prisma.PostWhereInput[] = [base];
  if (opts.id) and.push({ id: opts.id });
  if (opts.tag) and.push({ hashtags: { has: opts.tag.toLowerCase() } });
  if (opts.authorId) and.push({ authorId: opts.authorId });
  if (opts.saved) and.push({ bookmarks: { some: { userId: me.id } } });
  if (opts.tab === 'following') and.push({ authorId: { in: [...mine, me.id] } });
  if (opts.tab === 'for-you') {
    // Your circle, yourself, and members who share one of your interests.
    and.push({ OR: [{ authorId: { in: [...mine, me.id] } }, { author: { profile: { is: { interests: { hasSome: me.profile!.interests } } } } }] });
  }
  const page = Math.max(1, Math.floor(opts.page || 1));
  const rows = await db.post.findMany({
    where: { AND: and }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * FEED_PAGE, take: FEED_PAGE + 1,
    include: {
      author, images: true,
      likes: { where: { userId: me.id } }, bookmarks: { where: { userId: me.id } },
      sharedPost: { include: { author } },
      comments: { where: { authorId: { notIn: hidden }, author: { suspendedAt: null } }, include: { author }, orderBy: { createdAt: 'asc' }, take: 100 },
      _count: { select: { likes: true, comments: true } },
    },
  });
  const posts = rows.slice(0, FEED_PAGE);
  const sharedIds = posts.flatMap(p => p.sharedPostId ?? []);
  const open = new Set((await db.post.findMany({ where: { AND: [{ id: { in: sharedIds } }, base] }, select: { id: true } })).map(p => p.id));
  return {
    page, more: rows.length > FEED_PAGE,
    posts: posts.map(({ likes, bookmarks, sharedPost, ...p }) => ({
      ...p, liked: likes.length > 0, saved: bookmarks.length > 0, mine: p.authorId === me.id,
      shared: sharedPost && open.has(sharedPost.id) ? { id: sharedPost.id, body: sharedPost.body, author: sharedPost.author } : null,
    })),
  };
}
export type FeedPost = Awaited<ReturnType<typeof feed>>['posts'][number];

async function notifyMentions(me: Viewer, body: string, postId: string) {
  const users = await db.user.findMany({ where: { username: { in: mentions(body) } } });
  for (const u of users) {
    const theirView = await db.user.findUnique({ where: { id: u.id }, include: { profile: true } });
    // Never notify someone about a post they cannot open.
    if (theirView?.profile && (await findVisible(theirView, postId).catch(() => null)))
      await notify(u.id, me.id, 'MENTION', `${me.name} mentioned you`, `/post/${postId}`);
  }
}
export async function ownedImages(userId: string, urls: string[]) {
  if ((await db.upload.count({ where: { userId, url: { in: urls } } })) !== urls.length) throw bad('Upload the image again.');
}
export async function createPost(me: Viewer, d: { body: string; type: PostType; link: string; images: string[]; sharedPostId?: string }) {
  if (d.type === 'ANNOUNCEMENT' && !atLeast(me.role, 'ADMIN')) throw forbidden('Only admins can post announcements.');
  await ownedImages(me.id, d.images);
  if (d.sharedPostId) await findVisible(me, d.sharedPostId);
  const post = await db.post.create({
    data: { authorId: me.id, body: d.body, type: d.type, link: d.link, hashtags: hashtags(d.body), sharedPostId: d.sharedPostId, images: { create: d.images.map(url => ({ url })) } },
  });
  await notifyMentions(me, d.body, post.id);
  return post;
}
export async function editPost(me: Viewer, id: string, body: string) {
  const { count } = await db.post.updateMany({ where: { id, authorId: me.id, removedAt: null }, data: { body, hashtags: hashtags(body), editedAt: new Date() } });
  if (!count) throw notFound('That post');
}
export async function deletePost(me: Viewer, id: string) {
  const post = await db.post.findUnique({ where: { id } });
  if (!post || (post.authorId !== me.id && !atLeast(me.role, 'MODERATOR'))) throw notFound('That post');
  await db.$transaction(async tx => {
    await tx.post.delete({ where: { id } });
    if (post.authorId !== me.id) await audit(tx, me.id, 'post.delete', id);
  });
}
export async function like(me: Viewer, postId: string, on: boolean) {
  const post = await findVisible(me, postId);
  if (!on) return void (await db.like.deleteMany({ where: { userId: me.id, postId } }));
  const added = await db.like.createMany({ data: { userId: me.id, postId }, skipDuplicates: true });
  if (added.count) await notify(post.authorId, me.id, 'LIKE', `${me.name} liked your post`, `/post/${postId}`);
}
export async function comment(me: Viewer, postId: string, body: string) {
  const post = await findVisible(me, postId);
  const c = await db.comment.create({ data: { postId, authorId: me.id, body } });
  await notify(post.authorId, me.id, 'COMMENT', `${me.name} commented on your post`, `/post/${postId}`);
  await notifyMentions(me, body, postId);
  return c;
}
export async function editComment(me: Viewer, id: string, body: string) {
  const { count } = await db.comment.updateMany({ where: { id, authorId: me.id }, data: { body, editedAt: new Date() } });
  if (!count) throw notFound('That comment');
}
export async function deleteComment(me: Viewer, id: string) {
  const { count } = await db.comment.deleteMany({ where: { id, ...(atLeast(me.role, 'MODERATOR') ? {} : { OR: [{ authorId: me.id }, { post: { authorId: me.id } }] }) } });
  if (!count) throw notFound('That comment');
}
