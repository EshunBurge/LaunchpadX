import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, toast, ActionButton, FormDialog, Report, Upload } from './client';
import { Avatar, Who, when } from './ui';
import type { FeedPost } from '@/lib/types';
import { preview } from '@/lib/backend';
import { label, POST_TYPES } from '@/lib/constants';

export function Composer({ admin }: { admin: boolean }) {
  const router = useRouter();
  const [images, setImages] = useState<string[]>([]), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, d = new FormData(form);
    setBusy(true); setError('');
    try {
      await api('/posts', 'POST', { body: d.get('body'), type: d.get('type'), link: d.get('link'), images });
      form.reset(); setImages([]); toast('Posted'); router.refresh();
    } catch (x) { setError((x as Error).message); }
    setBusy(false);
  }
  return (
    <form className="card stack mb-4" onSubmit={submit}>
      <textarea name="body" className="input" rows={3} maxLength={3000} required aria-label="Write a post" placeholder="Share a project, a win or a question. Use #hashtags and @usernames." />
      <input name="link" type="url" className="input" aria-label="Link (optional)" placeholder="Link (optional)" />
      {images.length > 0 && <div className="row">{images.map(u => <button type="button" key={u} className="btn" onClick={() => setImages(images.filter(i => i !== u))}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <Preview image={u} />Remove</button>)}</div>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row between">
        <div className="row">
          <select name="type" className="input !w-auto" aria-label="Post type">{POST_TYPES.filter(t => admin || t !== 'ANNOUNCEMENT').map(t => <option key={t} value={t}>{label(t)}</option>)}</select>
          {images.length < 4 && <Upload label="Add image" onUrl={u => setImages(v => [...v, u])} />}
        </div>
        <button className="btn primary" disabled={busy}>Post</button>
      </div>
    </form>
  );
}

function Preview({ image }: { image: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => { preview(image).then(setSrc); }, [image]);
  return <img src={src || undefined} alt="" width={48} height={48} />;
}

function Body({ text }: { text: string }) {
  // Rendered as React text nodes, so user content can never become markup.
  return <p className="whitespace-pre-wrap">{text.split(/((?:^|(?<=\s))[#@][\p{L}\p{N}_]+)/u).map((part, i) =>
    part.startsWith('#') ? <Link key={i} href={`/feed?tag=${encodeURIComponent(part.slice(1).toLowerCase())}`}>{part}</Link>
    : part.startsWith('@') ? <Link key={i} href={`/u/${part.slice(1).toLowerCase()}`}>{part}</Link> : part)}</p>;
}

export function PostCard({ post, viewerId, mod }: { post: FeedPost; viewerId: string; mod: boolean }) {
  const [liked, setLiked] = useState(post.liked), [count, setCount] = useState(post._count.likes), [show, setShow] = useState(false);
  const router = useRouter();
  useEffect(() => { setLiked(post.liked); setCount(post._count.likes); }, [post.liked, post._count.likes]);
  async function like() {
    const next = !liked;
    setLiked(next); setCount(c => c + (next ? 1 : -1)); // optimistic; rolled back on failure
    try { await api(`/posts/${post.id}/like`, next ? 'PUT' : 'DELETE'); router.refresh(); }
    catch (e) { setLiked(!next); setCount(c => c + (next ? -1 : 1)); toast((e as Error).message); }
  }
  return (
    <article className="card stack">
      <div className="row between">
        <Who user={post.author} sub={<><Link href={`/post/${post.id}`}>{when(post.createdAt)}</Link>{post.editedAt && ', edited'}</>} />
        {post.type !== 'TEXT' && <span className="tag">{label(post.type)}</span>}
      </div>
      <Body text={post.body} />
      {post.link && <a href={post.link} target="_blank" rel="noopener noreferrer nofollow" className="break-all">{post.link}</a>}
      {post.images.map(i => /* eslint-disable-next-line @next/next/no-img-element */ <img key={i.id} src={i.url} alt={`Image shared by ${post.author.name}`} loading="lazy" className="rounded-lg max-h-[480px] w-full object-cover" />)}
      {post.sharedPostId && <blockquote className="card">{post.shared ? <><p className="meta">Shared from <Link href={`/post/${post.shared.id}`}>{post.shared.author.name}</Link></p><Body text={post.shared.body} /></> : <p className="meta">The shared post is no longer available.</p>}</blockquote>}
      <div className="row">
        <button className="btn" onClick={like} aria-pressed={liked}>{liked ? 'Liked' : 'Like'} {count}</button>
        <button className="btn" onClick={() => setShow(!show)} aria-expanded={show}>Comments {post._count.comments}</button>
        <FormDialog trigger="Share" title="Share this post" url="/posts" extra={{ sharedPostId: post.id }} submit="Share post" done="Shared to your feed" fields={[{ name: 'body', label: 'Add your thoughts', type: 'textarea', required: true, max: 3000 }]} />
        <ActionButton url={`/bookmarks/post/${post.id}`} method={post.saved ? 'DELETE' : 'PUT'} pressed={post.saved}>{post.saved ? 'Saved' : 'Save'}</ActionButton>
        {post.mine && <FormDialog trigger="Edit" title="Edit post" className="btn quiet" url={`/posts/${post.id}`} method="PATCH" submit="Save changes" fields={[{ name: 'body', label: 'Post', type: 'textarea', required: true, value: post.body, max: 3000 }]} />}
        {(post.mine || mod) && <ActionButton url={`/posts/${post.id}`} method="DELETE" confirm="This deletes the post and its comments." className="btn quiet danger" done="Post deleted">Delete</ActionButton>}
        {!post.mine && <Report type="POST" id={post.id} />}
      </div>
      {show && (
        <div className="stack">
          {post.comments.map(c => (
            <div key={c.id} className="row !items-start !flex-nowrap">
              <Avatar name={c.author.name} image={c.author.image} size={32} />
              <div className="min-w-0 flex-1">
                <p><Link href={`/u/${c.author.username}`} className="font-semibold">{c.author.name}</Link> <span className="meta">{when(c.createdAt)}{c.editedAt && ', edited'}</span></p>
                <Body text={c.body} />
                <div className="row">
                  {c.authorId === viewerId && <FormDialog trigger="Edit" title="Edit comment" className="btn quiet" url={`/comments/${c.id}`} method="PATCH" submit="Save changes" fields={[{ name: 'body', label: 'Comment', type: 'textarea', required: true, value: c.body, max: 2000 }]} />}
                  {(c.authorId === viewerId || post.mine || mod) && <ActionButton url={`/comments/${c.id}`} method="DELETE" confirm="Delete this comment?" className="btn quiet danger">Delete</ActionButton>}
                  {c.authorId !== viewerId && <Report type="COMMENT" id={c.id} />}
                </div>
              </div>
            </div>
          ))}
          <form className="row !flex-nowrap" onSubmit={async e => {
            e.preventDefault(); const form = e.currentTarget;
            try { await api(`/posts/${post.id}/comments`, 'POST', { body: new FormData(form).get('body') }); form.reset(); router.refresh(); }
            catch (x) { toast((x as Error).message); }
          }}>
            <input name="body" className="input" required maxLength={2000} aria-label="Write a comment" placeholder="Write a comment" />
            <button className="btn primary">Comment</button>
          </form>
        </div>
      )}
    </article>
  );
}

type Msg = { id: string; body: string; mine: boolean; at: string };
export function Chat({ id, name }: { id: string; name: string }) {
  const [data, setData] = useState<{ messages: Msg[]; otherReadAt: string } | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const load = useRef(async () => {});
  load.current = async () => {
    try { setData(await api(`/conversations/${id}/messages`)); setError(''); } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => {
    load.current();
    // Checks for new messages while the page is in view.
    const timer = setInterval(() => { if (!document.hidden) load.current(); }, 4000);
    return () => clearInterval(timer);
  }, [id]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [data?.messages.length]);
  const lastMine = data?.messages.filter(m => m.mine).at(-1);
  return (
    <div className="stack">
      <div className="flex flex-col gap-2 overflow-y-auto h-[52vh] p-1" role="log" aria-label={`Messages with ${name}`}>
        {!data && !error && <div className="skeleton" />}
        {data?.messages.length === 0 && <p className="meta">No messages yet. Say hello to {name}.</p>}
        {data?.messages.map(m => (
          <div key={m.id} className={`flex flex-col ${m.mine ? 'items-end' : 'items-start'}`}>
            <div className={`bubble ${m.mine ? 'mine' : ''}`}>{m.body}</div>
            <span className="meta">{new Date(m.at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}{m.id === lastMine?.id && (new Date(data.otherReadAt) >= new Date(m.at) ? ', read' : ', sent')}</span>
            {!m.mine && <Report type="MESSAGE" id={m.id} />}
          </div>
        ))}
        <div ref={end} />
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <form className="row !flex-nowrap" onSubmit={async e => {
        e.preventDefault(); const form = e.currentTarget; const body = String(new FormData(form).get('body')).trim();
        if (!body) return;
        setBusy(true);
        try { await api(`/conversations/${id}/messages`, 'POST', { body }); form.reset(); await load.current(); } catch (x) { toast((x as Error).message); }
        setBusy(false);
      }}>
        <input name="body" className="input" maxLength={2000} autoComplete="off" aria-label="Message" placeholder="Write a message" />
        <button className="btn primary" disabled={busy}>Send</button>
      </form>
    </div>
  );
}
