/** What the Next.js server did around each page: load data, check who is signed in, redirect. */
import { Fragment, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { api, ApiError } from './backend'
import { atLeast, type RoleName } from './rules'
import { supabase } from './supabase'
export { api }

export type Viewer = { id: string; name: string; username: string | null; email: string; image: string | null; role: RoleName; ageConfirmedAt: string | null; onboarded: boolean; unread: number; profile: any }

let version = 0, cached: Promise<Viewer | null> | null = null
const listeners = new Set<() => void>()
/** Reload whatever is on screen, keeping what the person has typed. */
export function refresh() { version++; cached = null; listeners.forEach((l) => l()) }
export const useVersion = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l) } }, () => version)

export function me(): Promise<Viewer | null> {
  const next = (cached ??= signedIn().then((yes) => (yes ? api<Viewer>('/me') : null)).catch((e) => { if (e instanceof ApiError && e.status === 401) return null; cached = null; throw e }))
  return next
}
const signedIn = async () => !!(await supabase.auth.getSession()).data.session
class Redirect { constructor(public to: string) {} }
class Missing {}
export function redirect(to: string): never { throw new Redirect(to) }
export function notFound(): never { throw new Missing() }
export async function requireMember(): Promise<Viewer> {
  const u = await me()
  if (!u) redirect('/login')
  if (!u.onboarded) redirect('/onboarding')
  return u
}
export async function requireRole(min: RoleName) {
  const u = await requireMember()
  if (!atLeast(u.role, min)) redirect('/feed')
  return u
}

export const Problem = ({ title, text }: { title: string; text: string }) => (
  <div className="card stack max-w-md mx-auto m-6" role="alert"><h1>{title}</h1><p>{text}</p>
    <div><button className="btn primary" onClick={() => location.reload()}>Try again</button> <a className="btn" href={import.meta.env.BASE_URL}>Go home</a></div></div>
)

type Props = { params: Promise<any>; searchParams: Promise<any> }
export function page(render: (props: Props) => Promise<ReactNode>) {
  return function Page() {
    const params = useParams(), [query] = useSearchParams(), { pathname, search } = useLocation(), v = useVersion()
    const key = pathname + search
    const [state, setState] = useState<{ key: string; node?: ReactNode; error?: unknown }>()
    useEffect(() => {
      let live = true
      render({ params: Promise.resolve(params), searchParams: Promise.resolve(Object.fromEntries(query)) })
        .then((node) => { if (live) setState({ key, node }) })
        .catch((error) => { if (live) setState({ key, error }) })
      return () => { live = false }
    }, [key, v]) // eslint-disable-line react-hooks/exhaustive-deps
    if (state?.key !== key) return <div className="skeleton m-4" />
    const e = state.error
    if (e instanceof Redirect) return <Navigate to={e.to} replace />
    if (e instanceof Missing || (e instanceof ApiError && e.status === 404)) return <Problem title="Page not found" text="It may have been removed, or you may not have access to it." />
    if (e instanceof ApiError && e.status === 401) return <Navigate to="/login" replace />
    if (e) return <Problem title="This page didn't load" text={e instanceof ApiError ? e.message : 'Check your connection and try again.'} />
    return <Fragment key={key}>{state.node}</Fragment>
  }
}
