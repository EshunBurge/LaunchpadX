import { api, page, requireMember, requireRole, notFound, redirect, me } from '@/lib/app';
import Link from 'next/link';
import { ActionButton } from '@/components/client';
import { Empty, Head, when } from '@/components/ui';

export default page(async () => {
  await requireMember();
  const items = await api('/notifications');
  return (
    <>
      <Head title="Notifications"><div className="row">{items.some((n: any) => !n.readAt) && <ActionButton url="/notifications/read-all">Mark all as read</ActionButton>}<Link className="btn quiet" href="/settings?tab=notifications">Preferences</Link></div></Head>
      {items.length ? <ul className="stack">{items.map((n: any) => (
        <li key={n.id} className={`card row between ${n.readAt ? '' : '!border-[var(--link)]'}`}>
          <div className="min-w-0"><Link href={n.href} className={n.readAt ? '' : 'font-semibold'}>{n.text}</Link><p className="meta">{when(n.createdAt)}{!n.readAt && ', unread'}</p></div>
          <div className="row">{!n.readAt && <ActionButton url={`/notifications/${n.id}/read`} className="btn quiet">Mark read</ActionButton>}<ActionButton url={`/notifications/${n.id}`} method="DELETE" className="btn quiet" label="Delete notification">Delete</ActionButton></div>
        </li>
      ))}</ul> : <Empty>You're all caught up.</Empty>}
    </>
  );
})
