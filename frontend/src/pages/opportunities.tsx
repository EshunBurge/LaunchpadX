import { api, page, requireMember, requireRole, notFound, redirect, me } from '@/lib/app';
import Link from 'next/link';
import { ActionButton, FormDialog } from '@/components/client';
import { Empty, Head, Pager, when } from '@/components/ui';
import { label, OPP_CATEGORIES } from '@/lib/constants';

export default page(async ({ searchParams }) => {
  await requireMember();
  const q = await searchParams, page = Math.max(1, Number(q.page) || 1);
  const { rows, pending } = await api(`/opportunities?${new URLSearchParams(q)}`);
  const params = new URLSearchParams(Object.entries(q).filter(([k, v]) => k !== 'page' && v) as [string, string][]).toString();
  return (
    <>
      <Head title="Opportunities">
        <FormDialog trigger="Submit opportunity" title="Submit an opportunity" className="btn primary" url="/opportunities" submit="Submit" reset done="Published" fields={[
          { name: 'title', label: 'Title', required: true, max: 120 }, { name: 'organization', label: 'Organization', required: true, max: 100 },
          { name: 'category', label: 'Category', type: 'select', options: OPP_CATEGORIES.map(c => [c, label(c)] as [string, string]) },
          { name: 'description', label: 'Description', type: 'textarea', required: true, max: 3000 }, { name: 'requirements', label: 'Requirements', type: 'textarea', max: 1500 },
          { name: 'location', label: 'Location', max: 100 }, { name: 'remote', label: 'Remote is possible', type: 'checkbox' },
          { name: 'applyUrl', label: 'Application link', type: 'url', required: true }, { name: 'closesAt', label: 'Closing date', type: 'date' },
        ]} />
      </Head>
      {pending > 0 && <p className="card mb-4">{pending} of your submissions {pending === 1 ? 'is' : 'are'} waiting for moderator review.</p>}
      <form className="card mb-4 row" role="search">
        <input name="q" type="search" className="input !w-auto flex-1 min-w-40" aria-label="Search opportunities" placeholder="Search" defaultValue={q.q} />
        <select name="category" className="input !w-auto" aria-label="Category" defaultValue={q.category ?? ''}><option value="">Any category</option>{OPP_CATEGORIES.map(c => <option key={c} value={c}>{label(c)}</option>)}</select>
        <label className="check"><input type="checkbox" name="remote" value="1" defaultChecked={!!q.remote} /><span>Remote</span></label>
        <button className="btn">Search</button>
      </form>
      {rows.length ? <div className="stack">{rows.slice(0, 12).map((o: any) => (
        <article key={o.id} className="card row between">
          <div className="min-w-0"><h2><Link href={`/opportunities/${o.id}`}>{o.title}</Link></h2><p>{o.organization}</p><p className="meta">{[label(o.category), o.remote ? 'Remote' : o.location, o.closesAt ? `closes ${when(o.closesAt)}` : ''].filter(Boolean).join(', ')}</p></div>
          <ActionButton url={`/opportunities/${o.id}/bookmark`} method={o.bookmarks.length ? 'DELETE' : 'PUT'} pressed={!!o.bookmarks.length}>{o.bookmarks.length ? 'Saved' : 'Save'}</ActionButton>
        </article>
      ))}</div> : <Empty>No open opportunities match. Members can submit real ones above.</Empty>}
      <Pager page={page} more={rows.length > 12} base={`/opportunities${params ? `?${params}` : ''}`} />
    </>
  );
})
