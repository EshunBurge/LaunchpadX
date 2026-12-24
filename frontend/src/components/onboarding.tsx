import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, Fields, readForm, Upload, type Field } from './client';

export function Onboarding({ start, steps, needsAge, suggestions }: { start: number; steps: { title: string; fields: Field[] }[]; needsAge: boolean; suggestions: React.ReactNode }) {
  const router = useRouter();
  const [step, setStep] = useState(start), [error, setError] = useState(''), [saved, setSaved] = useState(''), [age, setAge] = useState(needsAge), [photo, setPhoto] = useState(false);
  const form = useRef<HTMLFormElement>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const total = 6, fields = steps[step - 1]?.fields ?? [];

  const save = async (extra: object = {}) => {
    const values = form.current ? readForm(form.current, fields) : {};
    if (!values.username) delete values.username;
    if (!values.name) delete values.name;
    await api('/me/profile', 'PATCH', { ...values, ...extra });
  };
  const autosave = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => save().then(() => setSaved('Progress saved')).catch(() => setSaved('')), 800);
  };
  async function go(next: number) {
    clearTimeout(timer.current); setError('');
    try {
      await save({ onboardingStep: Math.min(6, Math.max(1, next)) });
      setStep(next); setSaved(''); router.refresh();
    } catch (e) { setError((e as Error).message); }
  }
  if (age) return (
    <form className="card form" onSubmit={async e => {
      e.preventDefault(); const d = new FormData(e.currentTarget);
      try { await api('/me/age', 'POST', { isAdult: d.has('isAdult'), agreeTerms: d.has('agreeTerms') }); setAge(false); router.refresh(); } catch (x) { setError((x as Error).message); }
    }}>
      <h1>One thing first</h1>
      <label className="check"><input type="checkbox" name="isAdult" required /><span>I am 18 or older.</span></label>
      <label className="check"><input type="checkbox" name="agreeTerms" required /><span>I agree to the <Link href="/terms">terms</Link> and <Link href="/privacy">privacy policy</Link>.</span></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary">Continue</button>
    </form>
  );
  return (
    <div className="stack">
      <div><p className="meta">Step {step} of {total}</p><progress className="w-full accent-[var(--brand)]" max={total} value={step} aria-label="Setup progress" /></div>
      <h1>{step <= 4 ? steps[step - 1].title : step === 5 ? 'Add a profile photo' : 'People you might like to meet'}</h1>
      {step <= 4 && <form key={step} ref={form} className="card form" onChange={autosave} onSubmit={e => { e.preventDefault(); go(step + 1); }}><Fields fields={fields} /><button className="sr-only">Continue</button></form>}
      {step === 5 && <div className="card stack"><p>Optional. A photo helps people recognise you.</p>{photo && <p role="status">Photo added.</p>}<div><Upload label="Choose photo" onUrl={async url => { await api('/me/photo', 'POST', { url, kind: 'avatar' }); setPhoto(true); }} /></div></div>}
      {step === 6 && suggestions}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row between">
        <button className="btn" disabled={step === 1} onClick={() => go(step - 1)}>Back</button>
        <span className="meta" role="status">{saved}</span>
        {step < 6 ? <button className="btn primary" onClick={() => go(step + 1)}>Continue</button>
          : <button className="btn primary" onClick={async () => { try { await api('/me/profile', 'PATCH', { complete: true }); location.assign(`${import.meta.env.BASE_URL}feed`); } catch (e) { setError((e as Error).message); } }}>Finish</button>}
      </div>
    </div>
  );
}
