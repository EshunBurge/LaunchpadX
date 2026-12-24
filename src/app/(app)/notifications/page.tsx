import Link from 'next/link';
import { requireMember } from '@/server/session';
import { db } from '@/server/db';
import { ActionButton } from '@/components/client';
import { Empty, Head, when } from '@/components/ui';
export const metadata = { title: 'Notifications' };

export default async function Page() {
  const u = await requireMember();
  const items = await db.notification.findMany({ where: { userId: u.id }, orderBy: { createdAt: 'desc' }, take: 60 });
  return (
    <>
      <Head title="Notifications"><div className="row">{items.some(n => !n.readAt) && <ActionButton url="/notifications/read-all">Mark all as read</ActionButton>}<Link className="btn quiet" href="/settings?tab=notifications">Preferences</Link></div></Head>
      {items.length ? <ul className="stack">{items.map(n => (
        <li key={n.id} className={`card row between ${n.readAt ? '' : '!border-[var(--link)]'}`}>
          <div className="min-w-0"><Link href={n.href} className={n.readAt ? '' : 'font-semibold'}>{n.text}</Link><p className="meta">{when(n.createdAt)}{!n.readAt && ', unread'}</p></div>
          <div className="row">{!n.readAt && <ActionButton url={`/notifications/${n.id}/read`} className="btn quiet">Mark read</ActionButton>}<ActionButton url={`/notifications/${n.id}`} method="DELETE" className="btn quiet" label="Delete notification">Delete</ActionButton></div>
        </li>
      ))}</ul> : <Empty>You're all caught up.</Empty>}
    </>
  );
}
