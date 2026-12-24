import { useState, type FormEvent } from 'react';
import { applyTheme } from '@/lib/theme';
import { changePassword, deleteMyData } from '@/lib/backend';
import { appUrl, supabase } from '@/lib/supabase';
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
const attempt = async (action: () => Promise<unknown>) => {
  try { await action(); return { error: null }; } catch (e) { return { error: e as Error }; }
};
export function Account({ email }: { email: string }) {
  return (
    <div className="stack">
      <AuthBlock title="Change email" note={`Current: ${email}. We'll email you a link to confirm the change. This sign-in is shared with our other apps.`} fields={[['newEmail', 'New email', 'email']]} submit="Send confirmation"
        run={async v => { const r = await supabase.auth.updateUser({ email: v.newEmail }, { emailRedirectTo: `${appUrl()}settings` }); if (!r.error) toast('Check your email to confirm'); return r; }} />
      <AuthBlock title="Change password" note="Other devices are signed out." fields={[['currentPassword', 'Current password', 'password'], ['newPassword', 'New password (10 or more characters)', 'password']]} submit="Change password"
        run={v => attempt(async () => { await changePassword(v.currentPassword, v.newPassword); toast('Password changed'); })} />
      <AuthBlock title="Delete my LaunchpadX data" note="This permanently removes your profile, posts, messages and connections. It cannot be undone." fields={[['password', 'Your password', 'password']]} submit="Delete my data"
        run={v => attempt(async () => { await deleteMyData(v.password); location.assign(appUrl()); })} />
    </div>
  );
}
export function Sessions() {
  return (
    <div className="card stack">
      <h2>Active sessions</h2>
      <p>Signed in somewhere you shouldn't be? Sign out everywhere except this device.</p>
      <div><button className="btn primary" onClick={async () => { const { error } = await supabase.auth.signOut({ scope: 'others' }); toast(error ? error.message : 'Other sessions signed out'); }}>Sign out of other sessions</button></div>
    </div>
  );
}
export function Theme({ value }: { value: string }) {
  const [theme, setTheme] = useState(value);
  return (
    <fieldset className="card checks"><legend>Theme</legend>
      {['system', 'light', 'dark'].map(t => <label key={t} className="chip"><input type="radio" name="theme" checked={theme === t} onChange={() => {
        setTheme(t); applyTheme(t);
      }} /><span>{t[0].toUpperCase() + t.slice(1)}</span></label>)}
    </fieldset>
  );
}
