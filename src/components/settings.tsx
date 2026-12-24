'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';
import { toast } from './client';

function AuthBlock({ title, note, fields, submit, run }: { title: string; note?: string; fields: [string, string, string][]; submit: string; run: (v: Record<string, string>) => Promise<{ error: { message?: string } | null }> }) {
  const [error, setError] = useState('');
  return (
    <form className="card form !max-w-none" onSubmit={async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault(); const form = e.currentTarget; setError('');
      const res = await run(Object.fromEntries(new FormData(form)) as Record<string, string>);
      if (res.error) setError(res.error.message || 'That did not work.'); else form.reset();
    }}>
      <h2>{title}</h2>{note && <p className="meta">{note}</p>}
      {fields.map(([name, label, type]) => <label key={name} className="field"><span>{label}</span><input className="input" name={name} type={type} required /></label>)}
      {error && <p className="error" role="alert">{error}</p>}
      <div><button className="btn primary">{submit}</button></div>
    </form>
  );
}
export function Account({ email }: { email: string }) {
  return (
    <div className="stack">
      <AuthBlock title="Change email" note={`Current: ${email}. We'll email you a link to confirm the change.`} fields={[['newEmail', 'New email', 'email']]} submit="Send confirmation"
        run={async v => { const r = await authClient.changeEmail({ newEmail: v.newEmail, callbackURL: '/settings' }); if (!r.error) toast('Check your email to confirm'); return r; }} />
      <AuthBlock title="Change password" note="Other devices are signed out." fields={[['currentPassword', 'Current password', 'password'], ['newPassword', 'New password (10 or more characters)', 'password']]} submit="Change password"
        run={async v => { const r = await authClient.changePassword({ currentPassword: v.currentPassword, newPassword: v.newPassword, revokeOtherSessions: true }); if (!r.error) toast('Password changed'); return r; }} />
      <AuthBlock title="Delete account" note="This permanently removes your profile, posts, messages and connections. It cannot be undone." fields={[['password', 'Your password', 'password']]} submit="Delete my account"
        run={async v => { const r = await authClient.deleteUser({ password: v.password }); if (!r.error) location.assign('/'); return r; }} />
    </div>
  );
}
export function Sessions() {
  const [list, setList] = useState<{ token: string; userAgent?: string | null; updatedAt: Date; ipAddress?: string | null }[] | null>(null);
  const [current, setCurrent] = useState('');
  const load = async () => { setList((await authClient.listSessions()).data ?? []); setCurrent((await authClient.getSession()).data?.session.token ?? ''); };
  useEffect(() => { load(); }, []);
  return (
    <div className="card stack">
      <h2>Active sessions</h2>
      {!list && <div className="skeleton" />}
      {list?.map(s => <div key={s.token} className="row between"><div className="min-w-0"><p className="break-words">{s.userAgent || 'Unknown device'}</p><p className="meta">{s.token === current ? 'This device' : `Last active ${new Date(s.updatedAt).toLocaleDateString()}`}</p></div>
        {s.token !== current && <button className="btn" onClick={async () => { await authClient.revokeSession({ token: s.token }); load(); }}>Sign out</button>}</div>)}
      <div><button className="btn primary" onClick={async () => { await authClient.revokeOtherSessions(); toast('Other sessions signed out'); load(); }}>Sign out of other sessions</button></div>
      <p className="meta">Passwords are stored as Argon2id hashes. Sessions expire after 14 days without use.</p>
    </div>
  );
}
export function Theme({ value }: { value: string }) {
  const router = useRouter();
  const [theme, setTheme] = useState(value);
  return (
    <fieldset className="card checks"><legend>Theme</legend>
      {['system', 'light', 'dark'].map(t => <label key={t} className="chip"><input type="radio" name="theme" checked={theme === t} onChange={() => {
        setTheme(t); document.cookie = `theme=${t}; path=/; max-age=31536000; samesite=lax`;
        if (t === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
        router.refresh();
      }} /><span>{t[0].toUpperCase() + t.slice(1)}</span></label>)}
    </fieldset>
  );
}
