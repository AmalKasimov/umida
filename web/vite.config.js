import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Политика безопасности контента (CSP): только свои скрипты и шрифты, внешнее — только тайлы OSM.
// Добавляется только в сборку, чтобы не мешать dev-серверу Vite с его inline-скриптами.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data: blob: https://tile.openstreetmap.org",
  "connect-src 'self' https://tile.openstreetmap.org",
  "worker-src 'self' blob:",
  "child-src 'self' blob:",
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  'upgrade-insecure-requests',
].join('; ')

const csp = () => ({
  name: 'umida-csp',
  apply: 'build',
  transformIndexHtml: (html) => html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
})

// base: путь сайта на GitHub Pages (https://amalkasimov.github.io/umida/)
export default defineConfig({
  plugins: [react(), csp()],
  define: { __BUILD__: JSON.stringify(Date.now().toString(36)) }, // версия кэша service worker
  base: process.env.VITE_BASE ?? '/umida/',
})
