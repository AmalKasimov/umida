// Шрифт Inter хранится вместе с приложением (без запросов к Google Fonts — IP пользователя не уходит третьим лицам)
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@fontsource/inter/800.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import Crash from './Crash.jsx'
import './styles.css'

createRoot(document.getElementById('root')).render(<StrictMode><Crash><App /></Crash></StrictMode>)

// Офлайн-режим: кэш приложения и данных (только в собранной версии)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js?v=${__BUILD__}`).catch(() => {})
    // кладём в кэш то, что уже загрузилось при первом визите (оболочка, скрипты, данные, улицы)
    setTimeout(() => {
      if (!window.caches) return
      const base = location.origin + import.meta.env.BASE_URL
      const urls = new Set([base, ...performance.getEntriesByType('resource').map((e) => e.name.split('#')[0]).filter((u) => u.startsWith(base) && !u.endsWith('sw.js'))])
      caches.open('umida-' + __BUILD__).then((c) => Promise.all([...urls].map((u) => c.match(u).then((hit) => hit || c.add(u).catch(() => {}))))).catch(() => {})
    }, 6000)
  })
}
