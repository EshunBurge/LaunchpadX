import Link from 'next/link';
import { requireMember } from '@/server/session';
import { relations, toCards, suggestions } from '@/server/services/members';
import { ProfileCard } from '@/components/member';
import { Empty, Head, Tabs } from '@/components/ui';
export const metadata = { title: 'Connections' };

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const u = await requireMember(), tab = (await searchParams).tab || 'connections';
  const all = await toCards(u, [...(await relations(u.id)).keys()]);
  const state = tab === 'requests' ? 'incoming' : tab === 'sent' ? 'sent' : 'connected';
  const people = tab === 'suggested' ? await suggestions(u, 12) : all.filter(m => m.relation === state);
  const n = (s: string) => all.filter(m => m.relation === s).length;
  return (
    <>
      <Head title="Connections" />
      <Tabs active={tab} items={[['connections', '/connections', `Connections (${n('connected')})`], ['requests', '/connections?tab=requests', `Requests (${n('incoming')})`], ['sent', '/connections?tab=sent', `Sent (${n('sent')})`], ['suggested', '/connections?tab=suggested', 'Suggested']]} />
      {people.length ? <div className="grid-cards">{people.map(m => <ProfileCard key={m.id} m={m} />)}</div>
        : <Empty>{tab === 'requests' ? 'No requests waiting.' : tab === 'sent' ? 'No pending requests.' : <>Nobody here yet. <Link href="/discover">Find someone to meet.</Link></>}</Empty>}
    </>
  );
}
