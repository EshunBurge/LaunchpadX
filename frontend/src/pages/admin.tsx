import { api, page, requireMember, requireRole, notFound, redirect, me } from '@/lib/app';
import { ActionButton, ApiForm, FormDialog } from '@/components/client';
import { Empty, Head, Tabs, when } from '@/components/ui';
import { atLeast, canModerateUser } from '@/lib/rules';
import { label } from '@/lib/constants';

export default page(async ({ searchParams }) => {
  const me = await requireRole('MODERATOR'), q = await searchParams, admin = atLeast(me.role, 'ADMIN'), tab = q.tab || 'overview';
  const tabs: [string, string, string][] = ['overview', 'reports', 'opportunities', ...(admin ? ['users', 'communities', 'announcements'] : []), 'history'].map(t => [t, `/admin?tab=${t}`, label(t.toUpperCase())]);
  let body: React.ReactNode;
  if (tab === 'reports') {
    const rows = await api('/admin/reports');
    body = rows.length ? <div className="stack">{rows.map((r: any) => <div key={r.id} className="card stack"><p><strong>{label(r.targetType)}</strong>, reported by {r.reporter.name} on {when(r.createdAt)}</p><p>Reason: {r.reason}</p><blockquote className="card whitespace-pre-wrap">{r.snapshot}</blockquote>
      <div className="row">{(admin || r.targetType !== 'USER') && <ActionButton url={`/admin/reports/${r.id}`} body={{ action: 'remove' }} confirm={r.targetType === 'USER' ? 'Suspend this account?' : 'Remove this content?'} className="btn primary">{r.targetType === 'USER' ? 'Suspend account' : 'Remove content'}</ActionButton>}<ActionButton url={`/admin/reports/${r.id}`} body={{ action: 'dismiss' }}>Dismiss</ActionButton></div></div>)}</div> : <Empty>No open reports.</Empty>;
  } else if (tab === 'opportunities') {
    const rows = await api('/admin/opportunities');
    body = rows.length ? <div className="stack">{rows.map((o: any) => <div key={o.id} className="card stack"><h2>{o.title}</h2><p>{o.organization}, submitted by {o.author.name}</p><p className="whitespace-pre-wrap">{o.description}</p><p className="break-all">{o.applyUrl}</p>
      <div className="row"><ActionButton url={`/admin/opportunities/${o.id}`} body={{ status: 'APPROVED' }} className="btn primary">Approve</ActionButton><ActionButton url={`/admin/opportunities/${o.id}`} body={{ status: 'REMOVED' }}>Reject</ActionButton></div></div>)}</div> : <Empty>Nothing waiting for review.</Empty>;
  } else if (tab === 'users' && admin) {
    const users = await api(`/admin/users?q=${encodeURIComponent(q.q ?? '')}`);
    body = <><form className="row !flex-nowrap mb-4"><input type="hidden" name="tab" value="users" /><input name="q" className="input" aria-label="Search users" placeholder="Name, email or username" defaultValue={q.q} /><button className="btn">Search</button></form>
      <div className="stack">{users.map((x: any) => <div key={x.id} className="card row between"><div className="min-w-0"><p className="font-semibold">{x.name}{x.suspendedAt && <span className="tag ml-2">Suspended</span>}</p><p className="meta break-all">{x.email}, {label(x.role)}</p></div>
        <div className="row">
          {x.id !== me.id && canModerateUser(me.role, x.role) && <ActionButton url={`/admin/users/${x.id}/suspension`} body={{ suspended: !x.suspendedAt }} confirm={x.suspendedAt ? `Restore ${x.name}?` : `Suspend ${x.name}? She is signed out at once.`}>{x.suspendedAt ? 'Restore' : 'Suspend'}</ActionButton>}
          {x.id !== me.id && me.role === 'SUPERADMIN' && <FormDialog trigger="Change role" title={`Role for ${x.name}`} url={`/admin/users/${x.id}/role`} method="PUT" submit="Save role" fields={[{ name: 'role', label: 'Role', type: 'select', value: x.role, options: ['USER', 'MODERATOR', 'ADMIN', 'SUPERADMIN'].map((r: any) => [r, label(r)] as [string, string]) }]} />}
        </div></div>)}</div></>;
  } else if (tab === 'communities' && admin) {
    const groups = await api('/admin/communities');
    body = <div className="stack"><div className="card"><ApiForm url="/admin/communities" fields={[{ name: 'name', label: 'Group name', required: true, max: 60 }, { name: 'description', label: 'Description', type: 'textarea', required: true, max: 400 }]} submit="Create group" reset /></div>
      {groups.map((g: any) => <div key={g.id} className="card row between"><a href={`/communities/${g.slug}`}>{g.name}</a><ActionButton url={`/admin/communities/${g.id}`} method="DELETE" confirm={`Delete ${g.name} and all its discussions?`} className="btn danger">Delete</ActionButton></div>)}</div>;
  } else if (tab === 'announcements' && admin) {
    const past = await api('/admin/announcements');
    body = <div className="stack"><div className="card"><ApiForm url="/admin/announcements" fields={[{ name: 'title', label: 'Title', required: true, max: 80 }, { name: 'body', label: 'Message', type: 'textarea', required: true, max: 500 }]} submit="Send to everyone" reset done="Announcement sent" /></div>{past.map((a: any) => <div key={a.id} className="card"><h3>{a.title}</h3><p>{a.body}</p><p className="meta">{when(a.createdAt)}</p></div>)}</div>;
  } else if (tab === 'history') {
    const rows = await api('/admin/history');
    body = rows.length ? <ul className="stack">{rows.map((l: any) => <li key={l.id} className="card"><p><strong>{l.action}</strong> by {l.actor?.name ?? 'deleted account'}</p><p className="meta break-all">{when(l.createdAt)} {l.targetId} {l.detail}</p></li>)}</ul> : <Empty>No moderation actions yet.</Empty>;
  } else {
    const totals = await api('/admin/overview');
    body = <dl className="grid-cards">{Object.entries(totals as Record<string, number>).map(([k, v]) => <div key={k} className="card"><dt className="meta">{k}</dt><dd className="text-2xl font-semibold">{v}</dd></div>)}</dl>;
  }
  return <><Head title="Admin" /><Tabs active={tab} items={tabs} />{body}</>;
})
