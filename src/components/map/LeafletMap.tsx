import { useEffect, useRef } from 'react'
import type { ServiceArea } from '../../content/types'
import type { LatLng } from '../../lib/geo'
import { BRAND_GOLD, BRAND_NAVY } from '../brand/Logo'

const pinSvg = (fill: string) =>
  `<svg width="32" height="41" viewBox="0 0 36 46" aria-hidden="true"><path d="M18 45C18 45 3 28 3 17a15 15 0 0 1 30 0c0 11-15 28-15 28Z" fill="${fill}" stroke="#F8F6F1" stroke-width="2"/><circle cx="18" cy="17" r="5" fill="${BRAND_GOLD}"/></svg>`

/**
 * OpenStreetMap via Leaflet (free, no key). Loads Leaflet on mount, so render it
 * only after the visitor asked for a map. Shows optional service-area circles,
 * a studio pin and a movable "picked" pin.
 */
export function LeafletMap({
  center,
  zoom = 12,
  areas = [],
  studio,
  picked,
  onPick,
  label,
  className = '',
}: {
  center: LatLng
  zoom?: number
  areas?: ServiceArea[]
  studio?: LatLng | null
  picked?: LatLng | null
  onPick?: (p: LatLng) => void
  label: string
  className?: string
}) {
  const el = useRef<HTMLDivElement>(null)
  const api = useRef<{ L: typeof import('leaflet'); map: import('leaflet').Map; layers: import('leaflet').LayerGroup } | null>(null)
  const onPickRef = useRef(onPick)
  useEffect(() => {
    onPickRef.current = onPick
  })

  // Create the map once.
  useEffect(() => {
    let cancelled = false
    let map: import('leaflet').Map | undefined
    void Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')]).then(([L]) => {
      if (cancelled || !el.current) return
      map = L.map(el.current, { center: [center.lat, center.lng], zoom, scrollWheelZoom: false })
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      }).addTo(map)
      const layers = L.layerGroup().addTo(map)
      map.on('click', (e: import('leaflet').LeafletMouseEvent) => onPickRef.current?.({ lat: e.latlng.lat, lng: e.latlng.lng }))
      api.current = { L, map, layers }
      draw()
    })
    return () => {
      cancelled = true
      map?.remove()
      api.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const draw = () => {
    const a = api.current
    if (!a) return
    const { L, layers } = a
    layers.clearLayers()
    for (const s of areas) {
      L.circle([s.lat, s.lng], { radius: s.radiusKm * 1000, color: '#A78B70', weight: 1.5, fillColor: '#A78B70', fillOpacity: 0.12 })
        .bindTooltip(s.name)
        .addTo(layers)
    }
    if (studio) L.marker([studio.lat, studio.lng], { icon: L.divIcon({ className: '', iconSize: [32, 41], iconAnchor: [16, 41], html: pinSvg(BRAND_NAVY) }), title: 'Studio' }).addTo(layers)
    if (picked) L.marker([picked.lat, picked.lng], { icon: L.divIcon({ className: '', iconSize: [32, 41], iconAnchor: [16, 41], html: pinSvg('#A0522D') }), title: 'Chosen location' }).addTo(layers)
  }

  // Redraw overlays when they change.
  useEffect(() => {
    draw()
    if (picked && api.current) api.current.map.panTo([picked.lat, picked.lng])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(areas), studio?.lat, studio?.lng, picked?.lat, picked?.lng])

  return <div ref={el} role="region" aria-label={label} className={`osm-warm ${className}`} />
}
