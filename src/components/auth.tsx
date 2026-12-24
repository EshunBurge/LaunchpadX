'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { authClient } from '@/lib/auth-client';
import { LogoBadge } from './brand';
import { Fields, readForm, type Field } from './client';
import { CAREER_STAGES, INTERESTS } from '@/lib/constants';

export type Mode = 'login' | 'register' | 'forgot' | 'reset';
const email: Field = { name: 'email', label: 'Email', required: true };
function strength(p: string) {
  const score = [p.length >= 10, p.length >= 14, /[a-z]/.test(p) && /[A-Z]/.test(p), /\d/.test(p), /[^\w\s]/.test(p)].filter(Boolean).length;
  return p.length < 10 ? 'Too short: use at least 10 characters' : score >= 4 ? 'Strong password' : score >= 3 ? 'Good password' : 'Weak: make it longer or mix in numbers and symbols';
}
const FIELDS: Record<Mode, Field[]> = {
  login: [email],
  forgot: [email],
  reset: [],
  register: [
    { name: 'name', label: 'Full name', required: true, max: 60 },
    { name: 'username', label: 'Username', required: true, max: 24, hint: '3 to 24 letters, numbers or underscores' },
    email,
    { name: 'careerStage', label: 'Career stage', type: 'select', options: [['', 'Choose one'], ...CAREER_STAGES.map(s => [s, s] as [string, string])] },
    { name: 'interests', label: 'Professional interests', type: 'checks', options: INTERESTS },
  ],
};
const TITLE: Record<Mode, [string, string]> = { login: ['Log in', 'Log in'], register: ['Join LaunchpadX', 'Create account'], forgot: ['Reset your password', 'Email me a reset link'], reset: ['Choose a new password', 'Save password'] };

export function AuthForm({ mode, token, providers = [] }: { mode: Mode; token?: string; providers?: ('github' | 'google')[] }) {
  const [error, setError] = useState(''), [notice, setNotice] = useState(''), [busy, setBusy] = useState(false), [password, setPassword] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, v = readForm(form, FIELDS[mode]) as any, d = new FormData(form);
    setBusy(true); setError(''); setNotice('');
    const res =
      mode === 'login' ? await authClient.signIn.email({ email: v.email, password, callbackURL: '/feed' })
      : mode === 'register' ? await authClient.signUp.email({ ...v, password, callbackURL: '/onboarding', agreeTerms: d.has('agreeTerms'), isAdult: d.has('isAdult') } as any)
      : mode === 'forgot' ? await authClient.requestPasswordReset({ email: v.email, redirectTo: '/reset-password' })
      : await authClient.resetPassword({ newPassword: password, token: token ?? '' });
    setBusy(false);
    if (res.error) return setError(res.error.status === 403 ? 'Verify your email first. We just sent you a new link.' : res.error.status === 429 ? 'Too many attempts. Wait a few minutes and try again.' : res.error.message || 'That did not work. Try again.');
    if (mode === 'login') location.assign('/feed');
    else if (mode === 'register') setNotice('Check your email and open the link to verify your account. If you already have an account, log in instead.');
    else if (mode === 'forgot') setNotice('If an account uses that address, a reset link is on its way.');
    else setNotice('Password changed. You can log in now.');
  }
  return (
    <div className="card stack">
      <LogoBadge />
      <h1 className="text-center">{TITLE[mode][0]}</h1>
      {notice ? <p role="status">{notice}</p> : (
        <form className="form" onSubmit={submit}>
          <Fields fields={FIELDS[mode]} />
          {mode !== 'forgot' && (
            <label className="field"><span>{mode === 'reset' ? 'New password' : 'Password'}</span>
              <input className="input" type="password" name="password" required minLength={mode === 'login' ? 1 : 10} maxLength={128} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} />
              {mode !== 'login' && password && <small aria-live="polite">{strength(password)}</small>}
            </label>
          )}
          {mode === 'register' && <>
            <label className="check"><input type="checkbox" name="isAdult" required /><span>I am 18 or older.</span></label>
            <label className="check"><input type="checkbox" name="agreeTerms" required /><span>I agree to the <Link href="/terms" target="_blank">terms</Link>, <Link href="/privacy" target="_blank">privacy policy</Link> and <Link href="/guidelines" target="_blank">community guidelines</Link>.</span></label>
          </>}
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn primary" disabled={busy}>{busy ? 'Working…' : TITLE[mode][1]}</button>
        </form>
      )}
      {(mode === 'login' || mode === 'register') && providers.map(p => <button key={p} className="btn" onClick={() => authClient.signIn.social({ provider: p, callbackURL: '/onboarding' })}>Continue with {p === 'github' ? 'GitHub' : 'Google'}</button>)}
      <p className="meta">
        {mode === 'login' && <><Link href="/forgot-password">Forgot password?</Link> New here? <Link href="/register">Create an account</Link></>}
        {mode !== 'login' && <Link href="/login">Back to log in</Link>}
      </p>
    </div>
  );
}
