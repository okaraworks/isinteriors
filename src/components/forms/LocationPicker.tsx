import { useState } from 'react'
import { useContent } from '../../content/store'
import { areaFor, DEFAULT_CENTER, type LatLng } from '../../lib/geo'
import { LeafletMap } from '../map/LeafletMap'

/**
 * Optional: the client drops a pin on OpenStreetMap or shares their device
 * location (the browser asks first). Nothing loads until they open the map.
 */
export function LocationPicker({ value, onChange }: { value: LatLng | null; onChange: (p: LatLng | null) => void }) {
  const { site } = useContent()
  const [open, setOpen] = useState(false)
  const [geoState, setGeoState] = useState<'idle' | 'busy' | 'denied' | 'unavailable'>('idle')
  const area = value ? areaFor(value, site.serviceAreas) : null
  const center = value ?? site.location ?? (site.serviceAreas[0] ? { lat: site.serviceAreas[0].lat, lng: site.serviceAreas[0].lng } : DEFAULT_CENTER)

  const useDevice = () => {
    if (!('geolocation' in navigator)) return setGeoState('unavailable')
    setGeoState('busy')
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setGeoState('idle')
        setOpen(true)
        onChange({ lat: p.coords.latitude, lng: p.coords.longitude })
      },
      (err) => setGeoState(err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable'),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    )
  }

  return (
    <div className="space-y-3">
      <p className="eyebrow">
        Pin the property on a map <span className="normal-case tracking-normal text-ink-soft">(optional)</span>
      </p>
      <div className="flex flex-wrap gap-3">
        {!open && (
          <button type="button" onClick={() => setOpen(true)} className="border border-line px-4 py-2.5 text-[0.65rem] font-semibold uppercase tracking-[0.16em] hover:border-espresso">
            Open map
          </button>
        )}
        <button type="button" onClick={useDevice} disabled={geoState === 'busy'} className="border border-line px-4 py-2.5 text-[0.65rem] font-semibold uppercase tracking-[0.16em] hover:border-espresso disabled:opacity-50">
          {geoState === 'busy' ? 'Finding you…' : 'Use my current location'}
        </button>
        {value && (
          <button type="button" onClick={() => onChange(null)} className="link-underline text-[0.65rem] font-semibold uppercase tracking-[0.16em]">
            Remove pin
          </button>
        )}
      </div>
      {geoState === 'denied' && <p className="text-xs text-ink-soft">Location permission was declined. You can tap the map instead.</p>}
      {geoState === 'unavailable' && <p className="text-xs text-ink-soft">Your device couldn&rsquo;t share a location. You can tap the map instead.</p>}
      {open && (
        <>
          <LeafletMap center={center} zoom={value ? 15 : 12} areas={site.serviceAreas} picked={value} onPick={onChange} label="Map: tap to place a pin on the property" className="aspect-[4/3] w-full border border-line sm:aspect-[16/9]" />
          <p className="text-xs text-ink-soft">Tap the map to place or move the pin. Map data © OpenStreetMap contributors.</p>
        </>
      )}
      {value && (
        <p role="status" className="text-sm">
          {site.serviceAreas.length === 0 ? 'Pin added.' : area ? `Pin added, inside our ${area.name} service area.` : 'Pin added. This is outside our usual areas, but we’ll still get back to you.'}
        </p>
      )}
      <p className="text-xs text-ink-soft">We only use the pin to find the property for your visit. It&rsquo;s saved to about 10 metres and nothing is shared.</p>
    </div>
  )
}
