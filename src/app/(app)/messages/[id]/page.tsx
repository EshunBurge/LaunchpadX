import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireMember } from '@/server/session';
import { conversation } from '@/server/services/messaging';
import { Chat } from '@/components/social';
import { ActionButton, Report } from '@/components/client';
import { Who } from '@/components/ui';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireMember();
  const c = await conversation(u, (await params).id).catch(() => null);
  if (!c) notFound();
  return (
    <div className="stack">
      <Link href="/messages">Back to messages</Link>
      <div className="row between"><Who user={c.other} /><div className="row">
        <Report type="USER" id={c.other.id} />
        <ActionButton url="/blocks" body={{ userId: c.other.id }} confirm={`Block ${c.other.name}? Neither of you will be able to see or message the other.`} redirect="/messages" className="btn quiet danger">Block</ActionButton>
      </div></div>
      <Chat id={c.id} name={c.other.name.split(' ')[0]} />
    </div>
  );
}
