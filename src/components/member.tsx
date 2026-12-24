import Link from 'next/link';
import { ActionButton, FormDialog } from './client';
import { Tags, Who } from './ui';
import type { MemberCard } from '@/server/services/members';

export function ConnectActions({ m }: { m: MemberCard }) {
  if (m.relation === 'connected') return <>
    <ActionButton url="/conversations" body={{ userId: m.id }} redirect="/messages/" className="btn primary">Message</ActionButton>
    <ActionButton url={`/connections/${m.connectionId}`} method="DELETE" confirm={`Remove ${m.name} from your connections?`} className="btn quiet">Remove connection</ActionButton>
  </>;
  if (m.relation === 'sent') return <ActionButton url={`/connections/${m.connectionId}`} method="DELETE" done="Request cancelled">Cancel request</ActionButton>;
  if (m.relation === 'incoming') return <>
    <ActionButton url={`/connections/${m.connectionId}/respond`} body={{ accept: true }} className="btn primary" done="Connected">Accept</ActionButton>
    <ActionButton url={`/connections/${m.connectionId}/respond`} body={{ accept: false }}>Decline</ActionButton>
  </>;
  return <FormDialog trigger="Connect" title={`Say hello to ${m.name}`} className="btn primary" url="/connections" extra={{ userId: m.id }} submit="Send request" done="Request sent"
    fields={[{ name: 'note', label: 'Your note', type: 'textarea', max: 300, value: `Hi ${m.name.split(' ')[0]}! ${m.why ? 'It looks like we have something in common. ' : ''}I'd love to connect.` }]} />;
}
export function ProfileCard({ m }: { m: MemberCard }) {
  return (
    <article className="card flex flex-col gap-3">
      {m.why && <p className="why">{m.why}</p>}
      <Who user={m} sub={m.headline || `@${m.username}`} />
      <p className="meta">{[m.location, m.mutual ? `${m.mutual} mutual connection${m.mutual > 1 ? 's' : ''}` : ''].filter(Boolean).join(', ')}</p>
      <Tags items={[...m.skills.slice(0, 4), ...m.interests.slice(0, 2)].filter((x, i, a) => a.indexOf(x) === i)} />
      {m.relation === 'incoming' && m.note && <p>“{m.note}”</p>}
      <div className="row mt-auto"><ConnectActions m={m} /><Link className="btn quiet" href={`/u/${m.username}`}>View profile</Link></div>
    </article>
  );
}
