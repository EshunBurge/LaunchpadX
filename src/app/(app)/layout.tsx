import { Nav } from '@/components/nav';
import { requireMember } from '@/server/session';
import { db } from '@/server/db';
import { atLeast } from '@/lib/rules';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requireMember();
  const unread = await db.notification.count({ where: { userId: u.id, readAt: null } });
  return (
    <div className="lg:grid lg:grid-cols-[230px_1fr]">
      <a href="#content" className="sr-only focus:not-sr-only">Skip to content</a>
      <Nav username={u.username!} staff={atLeast(u.role, 'MODERATOR')} unread={unread} />
      <main id="content" className="w-full max-w-4xl mx-auto px-4 py-6 pb-28 lg:pb-10 min-w-0">{children}</main>
    </div>
  );
}
