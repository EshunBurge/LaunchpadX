// Builds every icon and splash screen from public/brand/logo.png. Replace that file, then run `npm run icons`.
import sharp from 'sharp';
import { readFileSync } from 'node:fs';

const src = 'public/brand/logo.png';
const meta = await sharp(src).metadata();
const [r, g, b] = await sharp(src).extract({ left: 40, top: 40, width: 1, height: 1 }).removeAlpha().raw().toBuffer();
const background = { r, g, b };

// Square crop centred on the artwork, so it stays readable at small sizes. Proportions are never changed.
const { info } = await sharp(src).trim({ threshold: 40 }).toBuffer({ resolveWithObject: true });
const art = { x: -info.trimOffsetLeft, y: -info.trimOffsetTop, w: info.width, h: info.height };
const side = Math.min(meta.width, meta.height, Math.round(Math.max(art.w, art.h) * 1.24));
const clamp = (v, max) => Math.max(0, Math.min(max, Math.round(v)));
const mark = await sharp(src).extract({ left: clamp(art.x + art.w / 2 - side / 2, meta.width - side), top: clamp(art.y + art.h / 2 - side / 2, meta.height - side), width: side, height: side }).png().toBuffer();

const save = (input, size, file) => sharp(input).resize(size, size).png().toFile(`public/${file}`);
await save(mark, 256, 'brand/logo-mark.png');
await save(mark, 48, 'icons/favicon.png');
for (const size of [180, 192, 512]) await save(mark, size, `icons/icon-${size}.png`);
// The full artwork already sits inside the maskable safe zone.
for (const size of [192, 512]) await save(src, size, `icons/mask-${size}.png`);
// iOS launch screens (Android builds its own from the manifest).
for (const [w, h, dpr] of JSON.parse(readFileSync('src/lib/splash.json', 'utf8'))) {
  const logo = await sharp(mark).resize(Math.round(w * dpr * 0.5)).toBuffer();
  await sharp({ create: { width: w * dpr, height: h * dpr, channels: 3, background } }).composite([{ input: logo }]).png().toFile(`public/icons/splash-${w * dpr}x${h * dpr}.png`);
}
