'use client';
import { useEffect, useState } from 'react';

export function ServiceWorker() {
  const [waiting, setWaiting] = useState<globalThis.ServiceWorker | null>(null);
  const [install, setInstall] = useState<any>(null);
  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setInstall(e); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').then(reg => {
        const ready = (w: globalThis.ServiceWorker | null) => { if (w && navigator.serviceWorker.controller) setWaiting(w); };
        ready(reg.waiting);
        reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => w.state === 'installed' && ready(w)); });
      }).catch(() => {});
    }
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);
  if (!waiting && !install) return null;
  return (
    <div className="fixed right-3 bottom-20 z-40 card row">
      {waiting ? <><span>A new version is ready.</span><button className="btn primary" onClick={() => {
        navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
        waiting.postMessage('skip-waiting');
      }}>Update</button></>
        : <><button className="btn primary" onClick={async () => { await install.prompt(); setInstall(null); }}>Install app</button><button className="btn quiet" onClick={() => setInstall(null)}>Not now</button></>}
    </div>
  );
}
