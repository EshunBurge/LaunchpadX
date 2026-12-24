'use client';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';

export async function api<T = any>(url: string, method = 'GET', body?: unknown): Promise<T> {
  const form = body instanceof FormData;
  const res = await fetch(`/api/v1${url}`, { method, headers: body && !form ? { 'content-type': 'application/json' } : {}, body: form ? body : body ? JSON.stringify(body) : undefined })
    .catch(() => { throw new Error("You're offline. Reconnect and try again."); });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || 'Something went wrong. Try again.');
  return json.data as T;
}
export const toast = (message: string) => window.dispatchEvent(new CustomEvent('toast', { detail: message }));
export function Toaster() {
  const [msg, setMsg] = useState('');
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const on = (e: Event) => { setMsg((e as CustomEvent).detail); clearTimeout(t); t = setTimeout(() => setMsg(''), 3500); };
    window.addEventListener('toast', on);
    return () => window.removeEventListener('toast', on);
  }, []);
  return <div role="status" aria-live="polite">{msg && <div className="toast">{msg}</div>}</div>;
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return <dialog ref={ref} className="modal" onClose={onClose} aria-label={title}>{open && <><h2 className="mb-3">{title}</h2>{children}</>}</dialog>;
}

type ActionProps = { url: string; method?: string; body?: unknown; children: ReactNode; className?: string; confirm?: string; done?: string; redirect?: string; pressed?: boolean; label?: string };
export function ActionButton({ url, method = 'POST', body, children, className = 'btn', confirm, done, redirect, pressed, label }: ActionProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false), [ask, setAsk] = useState(false);
  async function run() {
    setAsk(false); setBusy(true);
    try {
      const res = await api<{ id?: string } | null>(url, method, body);
      if (done) toast(done);
      // A redirect ending in "/" opens the item the request returned.
      if (redirect) router.push(redirect.endsWith('/') && res?.id ? redirect + res.id : redirect);
      router.refresh();
    } catch (e) { toast((e as Error).message); }
    setBusy(false);
  }
  return (
    <>
      <button type="button" className={className} disabled={busy} aria-pressed={pressed} aria-label={label} onClick={() => (confirm ? setAsk(true) : run())}>{children}</button>
      {confirm && (
        <Modal open={ask} onClose={() => setAsk(false)} title="Are you sure?">
          <p className="mb-4">{confirm}</p>
          <div className="row between"><button className="btn primary" onClick={run}>Confirm</button><button className="btn" onClick={() => setAsk(false)}>Cancel</button></div>
        </Modal>
      )}
    </>
  );
}

export type Field = {
  name: string; label: string; type?: 'text' | 'textarea' | 'select' | 'checkbox' | 'checks' | 'datetime-local' | 'date' | 'url' | 'search';
  options?: (string | [string, string])[]; value?: string | boolean | string[]; required?: boolean; hint?: string; max?: number;
};
export function Fields({ fields }: { fields: Field[] }) {
  return <>{fields.map(f => {
    const opts = (f.options ?? []).map(o => (Array.isArray(o) ? o : [o, o]));
    if (f.type === 'checks') return (
      <fieldset key={f.name} className="checks"><legend>{f.label}</legend>
        {opts.map(([v, t]) => <label key={v} className="chip"><input type="checkbox" name={f.name} value={v} defaultChecked={(f.value as string[] | undefined)?.includes(v)} /><span>{t}</span></label>)}
      </fieldset>
    );
    if (f.type === 'checkbox') return (
      <label key={f.name} className="check"><input type="checkbox" name={f.name} defaultChecked={!!f.value} required={f.required} /><span>{f.label}{f.hint && <small className="meta block">{f.hint}</small>}</span></label>
    );
    const common = { name: f.name, className: 'input', required: f.required, defaultValue: f.value as string | undefined };
    return (
      <label key={f.name} className="field"><span>{f.label}</span>
        {f.type === 'textarea' ? <textarea {...common} rows={4} maxLength={f.max} />
          : f.type === 'select' ? <select {...common}>{opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
          : <input {...common} type={f.type ?? 'text'} maxLength={f.max} />}
        {f.hint && <small>{f.hint}</small>}
      </label>
    );
  })}</>;
}
export function readForm(form: HTMLFormElement, fields: Field[]) {
  const data = new FormData(form);
  return Object.fromEntries(fields.map(f => {
    if (f.type === 'checks') return [f.name, data.getAll(f.name)];
    if (f.type === 'checkbox') return [f.name, data.has(f.name)];
    const v = String(data.get(f.name) ?? '');
    return [f.name, f.type === 'datetime-local' && v ? new Date(v).toISOString() : v];
  }));
}
export function ApiForm({ url, method = 'POST', fields, submit, extra, done, redirect, reset }: { url: string; method?: string; fields: Field[]; submit: string; extra?: object; done?: string; redirect?: string; reset?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true); setError('');
    try {
      const res = await api<{ status?: string }>(url, method, { ...readForm(form, fields), ...extra });
      if (reset) form.reset();
      toast(res?.status === 'PENDING' ? 'Sent for review. It appears once a moderator approves it.' : done ?? 'Saved');
      if (redirect) router.push(redirect);
      router.refresh();
    } catch (x) { setError((x as Error).message); }
    setBusy(false);
  }
  return (
    <form className="form" onSubmit={onSubmit}>
      <Fields fields={fields} />
      {error && <p className="error" role="alert">{error}</p>}
      <div><button className="btn primary" disabled={busy}>{busy ? 'Working…' : submit}</button></div>
    </form>
  );
}
/** A button that opens a form in a dialog. */
export function FormDialog({ trigger, title, className = 'btn', ...form }: { trigger: string; title: string; className?: string } & Parameters<typeof ApiForm>[0]) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>{trigger}</button>
      <Modal open={open} onClose={() => setOpen(false)} title={title}>
        <ApiForm {...form} />
        <button type="button" className="btn quiet mt-3" onClick={() => setOpen(false)}>Close</button>
      </Modal>
    </>
  );
}
export function Report({ type, id }: { type: string; id: string }) {
  return <FormDialog trigger="Report" title="Report to moderators" className="btn quiet" url="/reports" extra={{ targetType: type, targetId: id }} submit="Send report" done="Report sent to moderators"
    fields={[{ name: 'reason', label: "What's wrong?", type: 'textarea', required: true, max: 500, hint: 'Moderators see your reason and a copy of the item.' }]} />;
}
export function Upload({ onUrl, label }: { onUrl: (url: string) => void; label: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <label className="btn">
      {busy ? 'Uploading…' : label}
      <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={async e => {
        const file = e.target.files?.[0]; e.target.value = '';
        if (!file) return;
        setBusy(true);
        const fd = new FormData(); fd.set('file', file);
        try { onUrl((await api<{ url: string }>('/uploads', 'POST', fd)).url); } catch (x) { toast((x as Error).message); }
        setBusy(false);
      }} />
    </label>
  );
}
