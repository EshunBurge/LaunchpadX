import { api, page, requireMember, requireRole, notFound, redirect, me } from '@/lib/app';
import Link from 'next/link';
import { ActionButton } from '@/components/client';
import { Empty, Head } from '@/components/ui';

export default page(async ({ searchParams }) => {
  await requireMember();
  const q = (await searchParams).q ?? '';
  const groups = await api(`/communities?q=${encodeURIComponent(q)}`);
  return (
    <>
      <Head title="Communities" />
      <form role="search" className="row !flex-nowrap mb-4"><input name="q" type="search" className="input" aria-label="Search communities" placeholder="Search communities" defaultValue={q} /><button className="btn">Search</button></form>
      {groups.length ? <div className="grid-cards">{groups.map((g: any) => (
        <article key={g.id} className="card stack">
          <h2><Link href={`/communities/${g.slug}`}>{g.name}</Link></h2><p>{g.description}</p><p className="meta">{g._count.members} member{g._count.members === 1 ? '' : 's'}</p>
          <div>{g.members.length ? <ActionButton url={`/communities/${g.id}/membership`} method="DELETE" confirm={`Leave ${g.name}?`}>Leave</ActionButton> : <ActionButton url={`/communities/${g.id}/membership`} method="PUT" className="btn primary">Join</ActionButton>}</div>
        </article>
      ))}</div> : <Empty>No communities match.</Empty>}
    </>
  );
})
