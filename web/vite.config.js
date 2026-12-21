import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: путь сайта на GitHub Pages (https://amalkasimov.github.io/umida/)
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE ?? '/umida/',
})
