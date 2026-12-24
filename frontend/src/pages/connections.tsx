import { api, page, requireMember, requireRole, notFound, redirect, me } from '@/lib/app';
import Link from 'next/link';
import { ProfileCard } from '@/components/member';
import { Empty, Head, Tabs } from '@/components/ui';

export default page(async ({ searchParams }) => {
  await requireMember();
  const tab = (await searchParams).tab || 'connections';
  const all = await api('/connections');
  const state = tab === 'requests' ? 'incoming' : tab === 'sent' ? 'sent' : 'connected';
  const people = tab === 'suggested' ? await api('/suggestions?take=12') : all.filter((m: any) => m.relation === state);
  const n = (s: string) => all.filter((m: any) => m.relation === s).length;
  return (
    <>
      <Head title="Connections" />
      <Tabs active={tab} items={[['connections', '/connections', `Connections (${n('connected')})`], ['requests', '/connections?tab=requests', `Requests (${n('incoming')})`], ['sent', '/connections?tab=sent', `Sent (${n('sent')})`], ['suggested', '/connections?tab=suggested', 'Suggested']]} />
      {people.length ? <div className="grid-cards">{people.map((m: any) => <ProfileCard key={m.id} m={m} />)}</div>
        : <Empty>{tab === 'requests' ? 'No requests waiting.' : tab === 'sent' ? 'No pending requests.' : <>Nobody here yet. <Link href="/discover">Find someone to meet.</Link></>}</Empty>}
    </>
  );
})
