import { cookies } from 'next/headers';
import { requireMember } from '@/server/session';
import { db } from '@/server/db';
import { profileFields } from '@/server/fields';
import { Account, Sessions, Theme } from '@/components/settings';
import { ActionButton, ApiForm } from '@/components/client';
import { Head, Tabs, Who } from '@/components/ui';
export const metadata = { title: 'Settings' };

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const u = await requireMember(), tab = (await searchParams).tab || 'account';
  let body: React.ReactNode;
  if (tab === 'privacy') {
    const blocks = await db.block.findMany({ where: { blockerId: u.id }, include: { blocked: true } });
    body = <div className="stack"><div className="card"><ApiForm url="/me/profile" method="PATCH" fields={profileFields(u, []).privacy} submit="Save privacy settings" /></div>
      <div className="card stack"><h2>Blocked members</h2>{blocks.length ? blocks.map(b => <div key={b.blockedId} className="row between"><Who user={b.blocked} /><ActionButton url={`/blocks/${b.blockedId}`} method="DELETE">Unblock</ActionButton></div>) : <p className="meta">You haven't blocked anyone.</p>}</div></div>;
  } else if (tab === 'notifications') {
    const p = await db.notificationPreference.findUnique({ where: { userId: u.id } });
    body = <div className="card"><ApiForm url="/notification-preferences" method="PUT" submit="Save preferences" fields={[
      { name: 'inApp', label: 'In-app notifications', type: 'checkbox', value: p?.inApp ?? true },
      { name: 'email', label: 'Email notifications', type: 'checkbox', value: p?.email ?? false, hint: 'Emails never include message text.' },
      { name: 'connections', label: 'Connection and mentorship updates', type: 'checkbox', value: p?.connections ?? true },
      { name: 'messages', label: 'New messages', type: 'checkbox', value: p?.messages ?? true },
      { name: 'activity', label: 'Likes, comments and mentions', type: 'checkbox', value: p?.activity ?? true },
    ]} /></div>;
  } else if (tab === 'security') body = <Sessions />;
  else if (tab === 'appearance') body = <Theme value={(await cookies()).get('theme')?.value ?? 'system'} />;
  else body = <Account email={u.email} />;
  return <><Head title="Settings" /><Tabs active={tab} items={['account', 'privacy', 'notifications', 'security', 'appearance'].map(t => [t, `/settings?tab=${t}`, t[0].toUpperCase() + t.slice(1)] as [string, string, string])} />{body}</>;
}
