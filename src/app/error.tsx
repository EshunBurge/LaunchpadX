'use client';
export default function Error({ reset }: { reset: () => void }) {
  return <main className="max-w-md mx-auto p-6"><div className="card stack" role="alert"><h1>This page didn't load</h1><p>Check your connection and try again.</p><button className="btn primary" onClick={reset}>Try again</button></div></main>;
}
