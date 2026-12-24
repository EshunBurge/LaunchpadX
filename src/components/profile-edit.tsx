'use client';
import { useRouter } from 'next/navigation';
import { api, toast, Upload } from './client';

export function Photos() {
  const router = useRouter();
  const set = (kind: 'avatar' | 'cover') => async (url: string) => {
    try { await api('/me/photo', 'POST', { url, kind }); toast('Image updated'); router.refresh(); } catch (e) { toast((e as Error).message); }
  };
  return <div className="row"><Upload label="Change profile photo" onUrl={set('avatar')} /><Upload label="Change cover image" onUrl={set('cover')} /></div>;
}
