import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles.css'

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)

// Офлайн-режим: кэш приложения и данных (только в собранной версии)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {})
    // кладём в кэш то, что уже загрузилось при первом визите (оболочка, скрипты, данные, улицы)
    setTimeout(() => {
      if (!window.caches) return
      const base = location.origin + import.meta.env.BASE_URL
      const urls = new Set([base, ...performance.getEntriesByType('resource').map((e) => e.name.split('#')[0]).filter((u) => u.startsWith(base) && !u.endsWith('sw.js'))])
      caches.open('umida-v1').then((c) => Promise.all([...urls].map((u) => c.match(u).then((hit) => hit || c.add(u).catch(() => {}))))).catch(() => {})
    }, 6000)
  })
}
