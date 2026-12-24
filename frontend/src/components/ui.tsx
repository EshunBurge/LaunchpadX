import Link from 'next/link';
import type { ReactNode } from 'react';

export function Avatar({ name, image, size = 44 }: { name: string; image?: string | null; size?: number }) {
  const style = { width: size, height: size, fontSize: size * 0.34 };
  if (image) return /* eslint-disable-next-line @next/next/no-img-element */ <img className="av" src={image} alt="" style={style} loading="lazy" />;
  return <span className="av" style={style} aria-hidden="true">{name.match(/(?<![\p{L}\p{N}])[\p{L}\p{N}]/gu)?.slice(0, 2).join('').toUpperCase()}</span>;
}
export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>;
export const Tags = ({ items }: { items: string[] }) => (items.length ? <ul className="tags">{items.map(t => <li key={t}>{t}</li>)}</ul> : null);
export const Head = ({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) => (
  <header className="row between mb-5"><div><h1>{title}</h1>{sub && <p className="meta">{sub}</p>}</div>{children}</header>
);
export function Who({ user, sub, size }: { user: { name: string; username: string | null; image: string | null }; sub?: ReactNode; size?: number }) {
  return (
    <div className="row !flex-nowrap min-w-0">
      <Avatar name={user.name} image={user.image} size={size} />
      <div className="min-w-0"><Link href={`/u/${user.username}`} className="font-semibold !text-[var(--ink)]">{user.name}</Link><div className="meta">{sub}</div></div>
    </div>
  );
}
export function Tabs({ items, active }: { items: [string, string, string][]; active: string }) {
  return <nav className="tabs mb-4" aria-label="Sections">{items.map(([key, href, text]) => <Link key={key} href={href} aria-current={key === active ? 'page' : undefined}>{text}</Link>)}</nav>;
}
export function Pager({ page, more, base }: { page: number; more: boolean; base: string }) {
  if (page === 1 && !more) return null;
  const to = (p: number) => `${base}${base.includes('?') ? '&' : '?'}page=${p}`;
  return (
    <nav className="row between mt-5" aria-label="Pages">
      {page > 1 ? <Link className="btn" href={to(page - 1)}>Previous page</Link> : <span />}
      {more && <Link className="btn" href={to(page + 1)}>Next page</Link>}
    </nav>
  );
}
export const when = (d: string | Date) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
