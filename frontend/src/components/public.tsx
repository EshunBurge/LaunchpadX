import Link from 'next/link';
import { Brand } from './brand';

export function PublicShell({ children, narrow }: { children: React.ReactNode; narrow?: boolean }) {
  return (
    <>
      <header className="max-w-5xl mx-auto flex justify-between items-center gap-3 px-4 py-4">
        <Link href="/" className="no-underline"><Brand /></Link>
        <nav className="row" aria-label="Account"><Link className="btn quiet" href="/login">Log in</Link><Link className="btn primary" href="/register">Join</Link></nav>
      </header>
      <main className={`mx-auto px-4 py-6 ${narrow ? 'max-w-xl' : 'max-w-5xl'}`}>{children}</main>
      <footer className="max-w-5xl mx-auto px-4 py-8 mt-10 border-t border-[var(--line)] row between">
        <Brand size={22} />
        <nav className="row" aria-label="Legal"><Link href="/terms">Terms</Link><Link href="/privacy">Privacy</Link><Link href="/guidelines">Community guidelines</Link></nav>
      </footer>
    </>
  );
}

export function Contact() {
  const email = import.meta.env.VITE_CONTACT_EMAIL as string | undefined;
  return email ? <><h2>Contact</h2><p>Questions or requests: <a href={`mailto:${email}`}>{email}</a></p></> : null;
}
