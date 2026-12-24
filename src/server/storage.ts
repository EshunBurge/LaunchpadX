import { mkdir, writeFile, readFile, unlink } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { db } from './db';
import { env } from './env';
import { AppError, bad, notFound } from './errors';

export const MAX_UPLOAD = 4 * 1024 * 1024;

/** Re-encodes every upload: rejects non-images and strips metadata such as GPS position. */
export async function storeImage(userId: string, file: File) {
  if (file.size > MAX_UPLOAD) throw new AppError(413, 'Images must be 4 MB or smaller.');
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw bad('Use a JPEG, PNG or WebP image.');
  const input = Buffer.from(await file.arrayBuffer());
  let out: Buffer;
  try {
    const img = sharp(input, { limitInputPixels: 30_000_000 });
    const { format } = await img.metadata();
    if (!['jpeg', 'png', 'webp'].includes(format ?? '')) throw new Error('type');
    out = await img.rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  } catch { throw bad("That file isn't a readable image."); }
  const name = `${randomUUID()}.webp`;
  const inDb = env.storageMode === 'database';
  const url = inDb ? `/api/v1/files/${name}` : env.storageMode === 'cloudinary' ? await cloudinary(out, name) : await local(out, name);
  await db.upload.create({ data: { userId, url, data: inDb ? new Uint8Array(out) : null } });
  return url;
}
async function local(data: Buffer, name: string) {
  if (env.storageMode !== 'local') throw new AppError(503, 'Image storage is not configured.');
  await mkdir('.uploads', { recursive: true });
  await writeFile(`.uploads/${name}`, data);
  return `/api/v1/files/${name}`;
}
/** Removes a member's stored images before the account is deleted. */
export async function deleteUserImages(userId: string) {
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
  for (const { url } of await db.upload.findMany({ where: { userId }, select: { url: true } })) {
    if (url.startsWith('/api/v1/files/')) await unlink(`.uploads/${url.split('/').pop()}`).catch(() => {});
    else if (cloud && key && secret) {
      const public_id = url.match(/(launchpadx\/[a-f0-9-]+)\.webp$/)?.[1];
      if (!public_id) continue;
      const timestamp = String(Math.floor(Date.now() / 1000));
      const signature = createHash('sha1').update(`invalidate=true&public_id=${public_id}&timestamp=${timestamp}${secret}`).digest('hex');
      const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/destroy`, { method: 'POST', body: new URLSearchParams({ invalidate: 'true', public_id, timestamp, api_key: key, signature }) });
      if (!res.ok) throw new AppError(502, 'Could not remove your images. Try again.');
    }
  }
}
export async function readLocal(name: string) {
  if (!/^[a-f0-9-]{36}\.webp$/.test(name)) throw notFound('That image');
  const row = await db.upload.findUnique({ where: { url: `/api/v1/files/${name}` }, select: { data: true } });
  if (row?.data) return row.data;
  return readFile(`.uploads/${name}`).catch(() => { throw notFound('That image'); });
}
async function cloudinary(data: Buffer, name: string) {
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
  if (!cloud || !key || !secret) throw new AppError(503, 'Image storage is not configured.');
  const params = { public_id: `launchpadx/${name.replace('.webp', '')}`, timestamp: String(Math.floor(Date.now() / 1000)) };
  const signature = createHash('sha1').update(Object.entries(params).map(([k, v]) => `${k}=${v}`).join('&') + secret).digest('hex');
  const form = new FormData();
  for (const [k, v] of Object.entries({ ...params, api_key: key, signature })) form.set(k, v);
  form.set('file', new Blob([new Uint8Array(data)]), name);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: 'POST', body: form });
  if (!res.ok) throw new AppError(502, 'Image upload failed. Try again.');
  return (await res.json()).secure_url as string;
}
