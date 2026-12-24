import { api, page, requireMember, requireRole, notFound, redirect, me } from '@/lib/app';
import Link from 'next/link';
import { Avatar, Empty, Head, when } from '@/components/ui';

export default page(async ({ searchParams }) => {
  await requireMember();
  const q = (await searchParams).q ?? '';
  const chats = await api(`/conversations?q=${encodeURIComponent(q)}`);
  return (
    <>
      <Head title="Messages" />
      <form role="search" className="row !flex-nowrap mb-4"><input name="q" type="search" className="input" aria-label="Search conversations" placeholder="Search by name" defaultValue={q} /><button className="btn">Search</button></form>
      {chats.length ? <ul className="stack">{chats.map((c: any) => (
        <li key={c.id}><Link href={`/messages/${c.id}`} className="card row !flex-nowrap no-underline !text-[var(--ink)]">
          <Avatar name={c.other.name} image={c.other.image} />
          <span className="min-w-0 flex-1"><strong className="block">{c.other.name}</strong><span className="meta block truncate">{c.last || 'No messages yet'}</span></span>
          <span className="meta">{c.unread ? <span className="count">New</span> : when(c.at)}</span>
        </Link></li>
      ))}</ul> : <Empty>{q ? 'No conversations match that name.' : <>Message a connection from your <Link href="/connections">connections</Link>.</>}</Empty>}
    </>
  );
})
