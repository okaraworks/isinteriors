import { useState } from 'react'
import { site } from '../../config/site'
import { useContent } from '../../content/store'
import { BRAND_GOLD, BRAND_NAVY } from '../brand/Logo'
import { osmDirectionsFor, osmLinkFor } from './osm'
import { LeafletMap } from './LeafletMap'

/**
 * Studio location on OpenStreetMap (free, no API key), drawn with Leaflet.
 * Tiles load only after the visitor presses "Show map", so no third-party
 * request is made on page load. Until the studio's coordinates are set
 * (VITE_STUDIO_LAT / VITE_STUDIO_LNG) a clearly marked placeholder is shown.
 */
export function StudioMap({ className = '' }: { className?: string }) {
  const [show, setShow] = useState(false)
  const { site: c } = useContent()
  const loc = c.location
  const osmLink = osmLinkFor(loc)
  const osmDirections = osmDirectionsFor(loc)

  if (!loc) {
    return (
      <div className={`flex aspect-[4/3] items-center justify-center border border-dashed border-taupe bg-beige/40 p-6 text-center ${className}`}>
        <p className="placeholder-text max-w-xs text-sm text-ink-soft">Studio map — add the studio's location to show it here.</p>
      </div>
    )
  }

  return (
    <div className={className}>
      <div className="relative aspect-[4/3] overflow-hidden border border-line bg-beige/50">
        {show ? (
          <LeafletMap center={loc} zoom={c.serviceAreas.length ? 11 : 16} studio={loc} areas={c.serviceAreas} label={`Map showing ${site.name}`} className="absolute inset-0" />
        ) : (
          <button type="button" onClick={() => setShow(true)} className="group absolute inset-0 flex flex-col items-center justify-center gap-3 text-center">
            <svg width="30" height="38" viewBox="0 0 36 46" aria-hidden="true" className="transition-transform duration-500 group-hover:-translate-y-1">
              <path d="M18 45C18 45 3 28 3 17a15 15 0 0 1 30 0c0 11-15 28-15 28Z" fill={BRAND_NAVY} />
              <circle cx="18" cy="17" r="5" fill={BRAND_GOLD} />
            </svg>
            <span className="text-[0.75rem] font-semibold uppercase tracking-[0.22em] text-espresso">Show map</span>
            <span className="max-w-[16rem] text-xs text-ink-soft">Loads OpenStreetMap</span>
          </button>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs uppercase tracking-[0.18em]">
        <a href={osmLink!} target="_blank" rel="noopener noreferrer" className="link-underline">Open in maps ↗</a>
        <a href={osmDirections!} target="_blank" rel="noopener noreferrer" className="link-underline">Directions ↗</a>
      </div>
      {c.serviceAreas.length > 0 && (
        <p className="mt-4 text-sm">
          <span className="eyebrow mr-2">Areas we serve</span>
          {c.serviceAreas.map((a) => a.name).join(' · ')}
        </p>
      )}
    </div>
  )
}
