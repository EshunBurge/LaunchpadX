import tailwind from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url))
export default defineConfig({
  base: process.env.BASE_PATH || '/LaunchpadX/',
  publicDir: '../public',
  plugins: [react(), tailwind()],
  css: { postcss: {} }, // not the older Next.js app's config one folder up
  resolve: { alias: { '@': at('./src'), 'next/link': at('./src/shim/link.tsx'), 'next/navigation': at('./src/shim/navigation.ts') } },
  test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}'] },
})
