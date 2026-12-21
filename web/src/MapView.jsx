import { useEffect, useRef } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'

const STYLE = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>',
    },
  },
  layers: [{ id: 'osm', type: 'raster', source: 'osm', paint: { 'raster-saturation': -0.6 } }],
}
const empty = { type: 'FeatureCollection', features: [] }

function gridGeoJSON(D) {
  const { dlat, dlng } = D.meta
  const features = []
  for (let i = 0; i < D.N; i++) {
    const la = D.cells.lat[i], ln = D.cells.lng[i]
    features.push({
      type: 'Feature', id: i, properties: { r: 0 },
      geometry: { type: 'Polygon', coordinates: [[[ln - dlng / 2, la - dlat / 2], [ln + dlng / 2, la - dlat / 2], [ln + dlng / 2, la + dlat / 2], [ln - dlng / 2, la + dlat / 2], [ln - dlng / 2, la - dlat / 2]]] },
    })
  }
  return { type: 'FeatureCollection', features }
}

function pinEl(text, color) {
  // внешний элемент двигает MapLibre (transform), внутренний — повёрнутая «капля»
  const el = document.createElement('div')
  el.innerHTML = `<div class="pin" style="background:${color}"><span>${text}</span></div>`
  return el
}

const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
export default function MapView({ D, view, night, selected, routes, places, reports, A, B, me, onMapClick, onPlaceClick, flyTo, crosshair }) {
  const box = useRef(null), map = useRef(null), ready = useRef(false), grid = useRef(null)
  const mk = useRef({}), handlers = useRef({})
  handlers.current = { onMapClick, onPlaceClick }

  useEffect(() => {
    const m = new maplibregl.Map({ container: box.current, style: STYLE, center: [69.268, 41.309], zoom: 12.6, attributionControl: { compact: true } })
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left')
    map.current = m
    window.__umidaMap = m // для автоматизированной записи демо и отладки
    // style.load срабатывает сразу после разбора стиля, не дожидаясь тайлов (важно для медленной мобильной сети)
    m.once('style.load', () => {
      grid.current = gridGeoJSON(D)
      m.addSource('grid', { type: 'geojson', data: grid.current })
      m.addLayer({ id: 'grid', type: 'fill', source: 'grid', paint: {
        'fill-color': ['interpolate', ['linear'], ['get', 'r'], 0, '#2bb673', 0.4, '#a5d44a', 0.65, '#f5c542', 0.8, '#f08a24', 0.92, '#d7263d', 1, '#9e1430'],
        'fill-opacity': ['interpolate', ['linear'], ['get', 'r'], 0, 0.08, 0.6, 0.3, 1, 0.6],
      } })
      m.addSource('sel', { type: 'geojson', data: empty })
      m.addLayer({ id: 'sel', type: 'line', source: 'sel', paint: { 'line-color': '#1b1830', 'line-width': 2.5 } })
      m.addSource('reports', { type: 'geojson', data: empty })
      m.addLayer({ id: 'reports', type: 'circle', source: 'reports', paint: { 'circle-radius': 5, 'circle-color': '#d7263d', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } })
      m.addSource('routes', { type: 'geojson', data: empty })
      m.addLayer({ id: 'short', type: 'line', source: 'routes', filter: ['==', ['get', 'k'], 'short'], layout: { 'line-cap': 'round' }, paint: { 'line-color': '#4a4566', 'line-width': 4, 'line-dasharray': [1.5, 1.5] } })
      m.addLayer({ id: 'safe-case', type: 'line', source: 'routes', filter: ['==', ['get', 'k'], 'safe'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': 10 } })
      m.addLayer({ id: 'safe', type: 'line', source: 'routes', filter: ['==', ['get', 'k'], 'safe'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#5b3cc4', 'line-width': 6 } })
      m.addSource('places', { type: 'geojson', data: empty })
      m.addLayer({ id: 'places', type: 'circle', source: 'places', paint: {
        'circle-radius': ['case', ['get', 'hl'], 9, ['get', 'open'], 6.5, 4.5],
        'circle-color': ['case', ['get', 'hl'], '#0f9d63', ['get', 'open'], '#5b3cc4', '#9b96b3'],
        'circle-stroke-color': '#fff', 'circle-stroke-width': 2,
      } })
      m.on('click', 'places', (e) => { e.preventDefault(); handlers.current.onPlaceClick(e.features[0].properties.id, e.lngLat) })
      m.on('mouseenter', 'places', () => (m.getCanvas().style.cursor = 'pointer'))
      m.on('mouseleave', 'places', () => (m.getCanvas().style.cursor = ''))
      m.on('click', (e) => { if (!e.defaultPrevented) handlers.current.onMapClick(e.lngLat) })
      ready.current = true
      m.fire('umida:ready')
    })
    return () => m.remove()
  }, [D])

  // Каждый эффект ждёт загрузки стиля
  const whenReady = (fn) => {
    const m = map.current; if (!m) return
    if (ready.current) fn(m); else m.once('umida:ready', () => fn(m))
  }

  useEffect(() => whenReady((m) => {
    const f = grid.current.features
    for (let i = 0; i < f.length; i++) f[i].properties.r = view.idx[i]
    m.getSource('grid').setData(grid.current)
  }), [view])

  useEffect(() => whenReady((m) => {
    m.setPaintProperty('osm', 'raster-brightness-max', night ? 0.55 : 1)
    m.setPaintProperty('osm', 'raster-saturation', night ? -0.85 : -0.6)
  }), [night])

  useEffect(() => whenReady((m) => {
    if (selected < 0) return m.getSource('sel').setData(empty)
    const { dlat, dlng } = D.meta, la = D.cells.lat[selected], ln = D.cells.lng[selected]
    m.getSource('sel').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: [[ln - dlng / 2, la - dlat / 2], [ln + dlng / 2, la - dlat / 2], [ln + dlng / 2, la + dlat / 2], [ln - dlng / 2, la + dlat / 2], [ln - dlng / 2, la - dlat / 2]] } })
  }), [selected])

  useEffect(() => whenReady((m) => {
    m.getSource('places').setData({ type: 'FeatureCollection', features: places.map((p) => ({ type: 'Feature', properties: { id: p.id, open: p.open, hl: p.hl }, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } })) })
  }), [places])

  useEffect(() => whenReady((m) => {
    m.getSource('reports').setData({ type: 'FeatureCollection', features: reports.map((r) => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [r.lng, r.lat] } })) })
  }), [reports])

  useEffect(() => whenReady((m) => {
    if (!routes) return m.getSource('routes').setData(empty)
    m.getSource('routes').setData({ type: 'FeatureCollection', features: [
      ...(routes.short ? [{ type: 'Feature', properties: { k: 'short' }, geometry: { type: 'LineString', coordinates: routes.short } }] : []),
      { type: 'Feature', properties: { k: 'safe' }, geometry: { type: 'LineString', coordinates: routes.safe } },
    ] })
  }), [routes])

  // Маркеры A, B и «я»
  useEffect(() => {
    const m = map.current; if (!m) return
    const set = (key, pos, make) => {
      if (!pos) { mk.current[key]?.remove(); delete mk.current[key]; return }
      if (!mk.current[key]) mk.current[key] = new maplibregl.Marker({ element: make(), anchor: key === 'me' ? 'center' : 'bottom' }).setLngLat([pos.lng, pos.lat]).addTo(m)
      else mk.current[key].setLngLat([pos.lng, pos.lat])
    }
    set('A', A, () => pinEl('A', '#0b7a4f'))
    set('B', B, () => pinEl('B', '#d7263d'))
    set('me', me, () => { const el = document.createElement('div'); el.className = 'me'; return el })
  }, [A, B, me])

  useEffect(() => {
    if (!flyTo || !map.current) return
    if (flyTo.bounds) map.current.fitBounds(flyTo.bounds, { padding: 60, duration: 700, maxZoom: 15 })
    else if (flyTo.ease) map.current.easeTo({ center: [flyTo.lng, flyTo.lat], zoom: flyTo.zoom ?? 16, duration: still ? 0 : 450, padding: { top: flyTo.padTop || 0, bottom: 0, left: 0, right: 0 } })
    else map.current.flyTo({ center: [flyTo.lng, flyTo.lat], zoom: flyTo.zoom ?? 15, duration: still ? 0 : 700 })
  }, [flyTo])

  useEffect(() => { if (map.current) map.current.getCanvas().style.cursor = crosshair ? 'crosshair' : '' }, [crosshair])

  return <div ref={box} className="map" />
}
