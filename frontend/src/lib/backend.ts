/** Talks to public.lpx_api(), which holds the privacy rules. Images are kept private and signed on the way out. */
import { supabase } from './supabase'

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message) }
}
const OFFLINE = "You're offline. Reconnect and try again."
export const BUCKET = 'lpx-images'
const IMAGE = /^lpx:([0-9a-f-]{36}\/[a-z0-9-]+\.(webp|jpg))$/

type Failure = { message: string; code?: string }
function fail(error: Failure, status: number): never {
  const code = error.code ?? ''
  if (/^PT\d{3}$/.test(code)) throw new ApiError(Number(code.slice(2)), error.message)
  if (!status || /failed to fetch|networkerror|load failed/i.test(error.message)) throw new ApiError(0, OFFLINE)
  if (status === 401) throw new ApiError(401, 'Sign in to continue.')
  if (code === '23514' || code === '23502') throw new ApiError(400, 'Check the form: something is too long, missing or not allowed.')
  if (code === '22P02' || code === '22007') throw new ApiError(400, "That value isn't valid.")
  throw new ApiError(500, 'Something went wrong. Try again.')
}

/** Swaps stored image references for short-lived signed links. */
async function sign(data: any): Promise<any> {
  const found: [any, string | number, string][] = []
  const walk = (node: any) => {
    if (!node || typeof node !== 'object') return
    for (const [k, v] of Object.entries(node)) {
      if (typeof v !== 'string') walk(v)
      // Only image fields: text people typed is never rewritten.
      else if (['image', 'coverImage', 'url', 'id'].includes(k) && IMAGE.test(v)) found.push([node, k, v.match(IMAGE)![1]])
    }
  }
  walk(data)
  if (!found.length) return data
  const { data: links } = await supabase.storage.from(BUCKET).createSignedUrls([...new Set(found.map((f) => f[2]))], 86_400)
  const byPath = new Map((links ?? []).map((l) => [l.path, l.signedUrl]))
  for (const [node, k, path] of found) node[k] = byPath.get(path) ?? null
  return data
}

export async function api<T = any>(url: string, method = 'GET', body?: unknown): Promise<T> {
  const u = new URL(url, 'https://x')
  const { data, error, status } = await supabase.rpc('lpx_api', { p_method: method, p_path: u.pathname.slice(1), p_query: Object.fromEntries(u.searchParams), p_body: body ?? {} })
  if (error) fail(error, status)
  return sign(data) as Promise<T>
}
export async function featured(): Promise<{ name: string; headline: string }[]> {
  const { data } = await supabase.rpc('lpx_featured')
  return data ?? []
}

async function userId() {
  const { data, error } = await supabase.auth.getSession()
  if (error) throw new ApiError(0, OFFLINE)
  if (!data.session) throw new ApiError(401, 'Sign in to continue.')
  return data.session.user.id
}

/** Redrawing the picture drops hidden details such as GPS position, and keeps it small. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new Error("That file isn't a readable image.") })
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  const as = (type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.82))
  let out = await as('image/webp')
  if (out?.type !== 'image/webp') out = await as('image/jpeg') // Safari cannot write WebP
  if (!out) throw new Error("That file isn't a readable image.")
  return out
}
export async function upload(file: File): Promise<string> {
  if (file.size > 12 * 1024 * 1024) throw new Error('Images must be 12 MB or smaller.')
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Use a JPEG, PNG or WebP image.')
  const blob = await shrink(file)
  const path = `${await userId()}/${crypto.randomUUID()}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: blob.type })
  if (error) throw new Error('Image upload failed. Try again.')
  return `lpx:${path}`
}
export async function preview(ref: string) {
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(ref.slice(4), 3600)
  return data?.signedUrl ?? ''
}

async function checkPassword(password: string) {
  const { data } = await supabase.auth.getUser()
  const { error } = await supabase.auth.signInWithPassword({ email: data.user?.email ?? '', password })
  if (error) throw new ApiError(403, 'Password is incorrect.')
}
export async function changePassword(current: string, next: string) {
  await checkPassword(current)
  const { error } = await supabase.auth.updateUser({ password: next })
  if (error) throw new ApiError(400, error.message)
  await supabase.auth.signOut({ scope: 'others' })
}
export async function deleteMyData(password: string) {
  await checkPassword(password)
  const folder = await userId()
  for (;;) {
    const { data } = await supabase.storage.from(BUCKET).list(folder, { limit: 100 })
    if (!data?.length) break
    const { error } = await supabase.storage.from(BUCKET).remove(data.map((f) => `${folder}/${f.name}`))
    if (error) throw new ApiError(502, 'Could not remove your images. Try again.')
  }
  await api('/me', 'DELETE')
  await supabase.auth.signOut()
}
