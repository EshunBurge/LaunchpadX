import { requireMember } from '@/server/session';
import { db } from '@/server/db';
import { blockedIds } from '@/server/services/shared';
import { FormDialog } from '@/components/client';
import { EventCard } from '@/components/event';
import { Empty, Head } from '@/components/ui';
export const metadata = { title: 'Events' };

export default async function Page() {
  const u = await requireMember();
  const events = await db.event.findMany({
    where: { removedAt: null, startsAt: { gte: new Date(Date.now() - 3 * 3600_000) }, organizerId: { notIn: await blockedIds(u.id) }, organizer: { suspendedAt: null } },
    include: { organizer: true, rsvps: { where: { userId: u.id } }, bookmarks: { where: { userId: u.id } }, _count: { select: { rsvps: true } } }, orderBy: { startsAt: 'asc' }, take: 60,
  });
  return (
    <>
      <Head title="Events">
        <FormDialog trigger="Create event" title="Create an event" className="btn primary" url="/events" submit="Publish event" reset done="Event published" fields={[
          { name: 'name', label: 'Event name', required: true, max: 120 }, { name: 'description', label: 'Description', type: 'textarea', required: true, max: 2000 },
          { name: 'startsAt', label: 'Date and time', type: 'datetime-local', required: true, hint: 'In your local time.' }, { name: 'location', label: 'Location or virtual link', required: true, max: 200 },
        ]} />
      </Head>
      {events.length ? <div className="stack">{events.map(e => <EventCard key={e.id} e={e} viewerId={u.id} />)}</div> : <Empty>No upcoming events. Create one.</Empty>}
    </>
  );
}
