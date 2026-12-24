import { api, page, requireMember, requireRole, notFound, redirect, me } from '@/lib/app';
import Link from 'next/link';
import { Chat } from '@/components/social';
import { ActionButton, Report } from '@/components/client';
import { Who } from '@/components/ui';

export default page(async ({ params }) => {
  await requireMember();
  const c = await api(`/conversations/${(await params).id}`);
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
})
