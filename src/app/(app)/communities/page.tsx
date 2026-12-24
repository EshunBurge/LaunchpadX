import Link from 'next/link';
import { requireMember } from '@/server/session';
import { db } from '@/server/db';
import { ActionButton } from '@/components/client';
import { Empty, Head } from '@/components/ui';
export const metadata = { title: 'Communities' };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const u = await requireMember(), q = (await searchParams).q ?? '';
  const groups = await db.community.findMany({
    where: q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { description: { contains: q, mode: 'insensitive' } }] } : {},
    include: { members: { where: { userId: u.id } }, _count: { select: { members: true } } }, orderBy: { name: 'asc' },
  });
  return (
    <>
      <Head title="Communities" />
      <form role="search" className="row !flex-nowrap mb-4"><input name="q" type="search" className="input" aria-label="Search communities" placeholder="Search communities" defaultValue={q} /><button className="btn">Search</button></form>
      {groups.length ? <div className="grid-cards">{groups.map(g => (
        <article key={g.id} className="card stack">
          <h2><Link href={`/communities/${g.slug}`}>{g.name}</Link></h2><p>{g.description}</p><p className="meta">{g._count.members} member{g._count.members === 1 ? '' : 's'}</p>
          <div>{g.members.length ? <ActionButton url={`/communities/${g.id}/membership`} method="DELETE" confirm={`Leave ${g.name}?`}>Leave</ActionButton> : <ActionButton url={`/communities/${g.id}/membership`} method="PUT" className="btn primary">Join</ActionButton>}</div>
        </article>
      ))}</div> : <Empty>No communities match.</Empty>}
    </>
  );
}
