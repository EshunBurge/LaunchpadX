import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Bell, Bookmark, Briefcase, CalendarDays, GraduationCap, Home, LogOut, Menu, MessageCircle, Search, Settings, Shield, User, Users, UsersRound } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Brand } from './brand';

export function Nav({ username, staff, unread }: { username: string; staff: boolean; unread: number }) {
  const path = usePathname(), router = useRouter(), [open, setOpen] = useState(false);
  const links = [
    ['/feed', 'Home', Home], ['/discover', 'Discover', Search], ['/connections', 'Connections', Users], ['/messages', 'Messages', MessageCircle],
    ['/notifications', 'Notifications', Bell], ['/mentorship', 'Mentorship', GraduationCap], ['/opportunities', 'Opportunities', Briefcase],
    ['/communities', 'Communities', UsersRound], ['/events', 'Events', CalendarDays], ['/saved', 'Saved', Bookmark],
    [`/u/${username}`, 'My profile', User], ['/settings', 'Settings', Settings], ...(staff ? [['/admin', 'Admin', Shield]] : []),
  ] as [string, string, typeof Home][];
  const item = ([href, text, Icon]: (typeof links)[number]) => (
    <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={path === href || path.startsWith(href + '/') ? 'page' : undefined}>
      <Icon size={19} aria-hidden="true" />{text}{href === '/notifications' && unread > 0 && <span className="count">{unread}</span>}
    </Link>
  );
  const signOut = async () => { await supabase.auth.signOut({ scope: 'local' }); router.refresh(); router.push('/login'); };
  return (
    <>
      <aside className="side hidden lg:flex flex-col gap-1 sticky top-0 h-dvh overflow-y-auto py-5 px-3 border-r border-[var(--line)]">
        <Link href="/feed" className="px-3 pb-4 no-underline"><Brand /></Link>
        <nav aria-label="Main">{links.map(item)}</nav>
        <button className="btn quiet !justify-start" onClick={signOut}><LogOut size={19} aria-hidden="true" />Log out</button>
      </aside>
      <header className="lg:hidden flex justify-between items-center px-4 py-3 border-b border-[var(--line)] bg-[var(--surface)] pt-[calc(12px+env(safe-area-inset-top))]">
        <Link href="/feed" className="no-underline"><Brand /></Link>
        <Link href="/notifications" className="btn quiet" aria-label={`Notifications, ${unread} unread`}><Bell size={20} />{unread > 0 && <span className="count">{unread}</span>}</Link>
      </header>
      {open && <div className="lg:hidden fixed inset-x-0 bottom-16 max-h-[70dvh] overflow-y-auto z-30 card side m-2" id="more"><nav aria-label="More">{links.slice(4).map(item)}</nav><button className="btn quiet" onClick={signOut}>Log out</button></div>}
      <nav aria-label="Primary" className="lg:hidden side fixed bottom-0 inset-x-0 z-40 grid grid-cols-5 bg-[var(--surface)] border-t border-[var(--line)] pb-[env(safe-area-inset-bottom)] text-xs">
        {links.slice(0, 4).map(([href, text, Icon]) => <Link key={href} href={href} className="!flex-col !gap-0 !justify-center h-16" aria-current={path.startsWith(href) ? 'page' : undefined}><Icon size={20} aria-hidden="true" />{text}</Link>)}
        <button className="flex flex-col items-center justify-center h-16" aria-expanded={open} aria-controls="more" onClick={() => setOpen(!open)}><Menu size={20} aria-hidden="true" />More</button>
      </nav>
    </>
  );
}
