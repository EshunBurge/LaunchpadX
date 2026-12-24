import Link from 'next/link';
export default function NotFound() { return <main className="max-w-md mx-auto p-6"><div className="card stack"><h1>Page not found</h1><p>It may have been removed, or you may not have access to it.</p><Link className="btn primary" href="/">Go home</Link></div></main>; }
