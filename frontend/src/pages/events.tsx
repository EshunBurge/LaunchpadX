import { api, page, requireMember, requireRole, notFound, redirect, me } from '@/lib/app';
import { FormDialog } from '@/components/client';
import { EventCard } from '@/components/event';
import { Empty, Head } from '@/components/ui';

export default page(async () => {
  const u = await requireMember();
  const events = await api('/events');
  return (
    <>
      <Head title="Events">
        <FormDialog trigger="Create event" title="Create an event" className="btn primary" url="/events" submit="Publish event" reset done="Event published" fields={[
          { name: 'name', label: 'Event name', required: true, max: 120 }, { name: 'description', label: 'Description', type: 'textarea', required: true, max: 2000 },
          { name: 'startsAt', label: 'Date and time', type: 'datetime-local', required: true, hint: 'In your local time.' }, { name: 'location', label: 'Location or virtual link', required: true, max: 200 },
        ]} />
      </Head>
      {events.length ? <div className="stack">{events.map((e: any) => <EventCard key={e.id} e={e} viewerId={u.id} />)}</div> : <Empty>No upcoming events. Create one.</Empty>}
    </>
  );
})
