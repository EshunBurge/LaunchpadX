import type { Metadata, Viewport } from 'next';
import { cookies, headers } from 'next/headers';
import './globals.css';
import { env } from '@/server/env';
import splash from '@/lib/splash.json';
import { Toaster } from '@/components/client';
import { ServiceWorker } from '@/components/pwa';

export const metadata: Metadata = {
  metadataBase: new URL(env.url),
  openGraph: { title: 'LaunchpadX', description: 'Where Women in Tech Connect, Collaborate, and Grow.', images: [{ url: '/brand/social.png', width: 1200, height: 630 }] },
  twitter: { card: 'summary_large_image' },
  title: { default: 'LaunchpadX', template: '%s | LaunchpadX' },
  description: 'Where Women in Tech Connect, Collaborate, and Grow.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icons/favicon.png', apple: '/icons/icon-180.png' },
  appleWebApp: {
    capable: true, title: 'LaunchpadX',
    startupImage: (splash as [number, number, number][]).map(([w, h, r]) => ({ url: `/icons/splash-${w * r}x${h * r}.png`, media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)` })),
  },
};
export const viewport: Viewport = { themeColor: '#1F2F4C', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default async function Root({ children }: { children: React.ReactNode }) {
  await headers(); // every page renders per request so it can carry the CSP nonce
  const theme = (await cookies()).get('theme')?.value;
  return (
    <html lang="en" data-theme={theme === 'light' || theme === 'dark' ? theme : undefined}>
      <body>{children}<Toaster /><ServiceWorker /></body>
    </html>
  );
}
