import { api, page, requireMember, requireRole, notFound, redirect, me } from '@/lib/app';
import { ActionButton, Report } from '@/components/client';
import { Who, when } from '@/components/ui';
import { atLeast } from '@/lib/rules';
import { label } from '@/lib/constants';

export default page(async ({ params }) => {
  const u = await requireMember();
  const o = await api(`/opportunities/${(await params).id}`);
  return (
    <article className="card stack">
      <h1>{o.title}</h1>
      <p><strong>{o.organization}</strong></p>
      <p className="meta">{[label(o.category), o.location, o.remote ? 'Remote possible' : '', o.closesAt ? `closes ${when(o.closesAt)}` : '', `published ${when(o.createdAt)}`].filter(Boolean).join(', ')}</p>
      {o.status !== 'APPROVED' && <p className="tag">{label(o.status)}</p>}
      <p className="whitespace-pre-wrap">{o.description}</p>
      {o.requirements && <><h2>Requirements</h2><p className="whitespace-pre-wrap">{o.requirements}</p></>}
      <Who user={o.author} sub="Submitted this" />
      <div className="row">
        <a className="btn primary" href={o.applyUrl} target="_blank" rel="noopener noreferrer nofollow">Apply on their site</a>
        <ActionButton url={`/opportunities/${o.id}/bookmark`} method={o.bookmarks.length ? 'DELETE' : 'PUT'} pressed={!!o.bookmarks.length}>{o.bookmarks.length ? 'Saved' : 'Save'}</ActionButton>
        {o.authorId === u.id ? <ActionButton url={`/opportunities/${o.id}`} method="DELETE" confirm="Delete this listing?" redirect="/opportunities" className="btn quiet danger">Delete</ActionButton> : <Report type="OPPORTUNITY" id={o.id} />}
      </div>
    </article>
  );
})
