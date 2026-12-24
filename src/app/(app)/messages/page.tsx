import Link from 'next/link';
import { requireMember } from '@/server/session';
import { list } from '@/server/services/messaging';
import { Avatar, Empty, Head, when } from '@/components/ui';
export const metadata = { title: 'Messages' };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const u = await requireMember(), q = (await searchParams).q ?? '';
  const chats = await list(u, q);
  return (
    <>
      <Head title="Messages" />
      <form role="search" className="row !flex-nowrap mb-4"><input name="q" type="search" className="input" aria-label="Search conversations" placeholder="Search by name" defaultValue={q} /><button className="btn">Search</button></form>
      {chats.length ? <ul className="stack">{chats.map(c => (
        <li key={c.id}><Link href={`/messages/${c.id}`} className="card row !flex-nowrap no-underline !text-[var(--ink)]">
          <Avatar name={c.other.name} image={c.other.image} />
          <span className="min-w-0 flex-1"><strong className="block">{c.other.name}</strong><span className="meta block truncate">{c.last || 'No messages yet'}</span></span>
          <span className="meta">{c.unread ? <span className="count">New</span> : when(c.at)}</span>
        </Link></li>
      ))}</ul> : <Empty>{q ? 'No conversations match that name.' : <>Message a connection from your <Link href="/connections">connections</Link>.</>}</Empty>}
    </>
  );
}
