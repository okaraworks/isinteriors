import type { ServiceArea } from '../content/types'

export type LatLng = { lat: number; lng: number }

/** Nairobi city centre — used only to centre maps when the studio hasn't set its own pin. */
export const DEFAULT_CENTER: LatLng = { lat: -1.2921, lng: 36.8219 }

export function distanceKm(a: LatLng, b: LatLng) {
  const R = 6371
  const dLat = ((b.lat - a.lat) * Math.PI) / 180
  const dLng = ((b.lng - a.lng) * Math.PI) / 180
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(s))
}

/** The nearest service area that contains the point, if any. */
export function areaFor(p: LatLng, areas: ServiceArea[]): ServiceArea | null {
  let best: ServiceArea | null = null
  let bestD = Infinity
  for (const a of areas) {
    const d = distanceKm(p, a)
    if (d <= a.radiusKm && d < bestD) {
      best = a
      bestD = d
    }
  }
  return best
}
