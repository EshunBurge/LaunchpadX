import { ActionButton, Report } from './client';
import { LocalTime } from './time';

type E = { id: string; name: string; description: string; startsAt: string; location: string; organizerId: string; organizer: { name: string }; rsvps: unknown[]; bookmarks: unknown[]; _count: { rsvps: number } };
export function EventCard({ e, viewerId }: { e: E; viewerId: string }) {
  const going = e.rsvps.length > 0, saved = e.bookmarks.length > 0;
  return (
    <article className="card stack">
      <div><h2>{e.name}</h2><p className="font-semibold"><LocalTime iso={new Date(e.startsAt).toISOString()} /></p>
        <p className="meta break-all">{/^https?:\/\//.test(e.location) ? <a href={e.location} target="_blank" rel="noopener noreferrer nofollow">{e.location}</a> : e.location}</p></div>
      <p className="whitespace-pre-wrap">{e.description}</p>
      <p className="meta">Organized by {e.organizer.name}. {e._count.rsvps} going.</p>
      <div className="row">
        <ActionButton url={`/events/${e.id}/rsvp`} method={going ? 'DELETE' : 'PUT'} className={going ? 'btn' : 'btn primary'} pressed={going}>{going ? 'Going' : 'RSVP'}</ActionButton>
        <ActionButton url={`/bookmarks/event/${e.id}`} method={saved ? 'DELETE' : 'PUT'} pressed={saved}>{saved ? 'Saved' : 'Save'}</ActionButton>
        {e.organizerId === viewerId ? <ActionButton url={`/events/${e.id}`} method="DELETE" confirm="Cancel and delete this event?" className="btn quiet danger">Cancel event</ActionButton> : <Report type="EVENT" id={e.id} />}
      </div>
    </article>
  );
}
