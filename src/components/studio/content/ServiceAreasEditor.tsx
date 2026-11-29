import { useState } from 'react'
import { saveContent } from '../../../content/store'
import type { ServiceArea, SiteContent } from '../../../content/types'
import { DEFAULT_CENTER, type LatLng } from '../../../lib/geo'
import { LeafletMap } from '../../map/LeafletMap'
import { EditorCard, Field, NumberInput, smallBtn, TextInput } from './fields'

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** Service areas drawn on the studio map and used to tell clients if their pin is covered. */
export function ServiceAreasEditor({ site, canSave, uid }: { site: SiteContent; canSave: boolean; uid?: string }) {
  const [areas, setAreas] = useState<ServiceArea[]>(site.serviceAreas)
  const [show, setShow] = useState(false)
  const [picked, setPicked] = useState<LatLng | null>(null)
  const [name, setName] = useState('')
  const [radius, setRadius] = useState(5)
  const dirty = !same(areas, site.serviceAreas)

  const add = () => {
    if (!picked || !name.trim() || !(radius > 0)) return
    setAreas((a) => [...a, { name: name.trim().slice(0, 60), lat: +picked.lat.toFixed(4), lng: +picked.lng.toFixed(4), radiusKm: Math.min(200, radius) }])
    setName('')
    setPicked(null)
  }
  const save = async () => {
    await saveContent('site', { ...site, serviceAreas: areas }, uid!)
  }

  return (
    <EditorCard
      id="areas"
      title="Service areas"
      intro="Circles on the studio map. When a client pins their home on the booking form, they see whether it falls inside an area. Leave empty to hide."
      onSave={save}
      canSave={canSave}
      dirty={dirty}
    >
      {!show ? (
        <button type="button" className={smallBtn} onClick={() => setShow(true)}>
          Open map to add areas
        </button>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <LeafletMap
            center={site.location ?? DEFAULT_CENTER}
            zoom={11}
            areas={picked && radius > 0 ? [...areas, { name: name || 'New area', ...picked, radiusKm: radius }] : areas}
            studio={site.location}
            picked={picked}
            onPick={setPicked}
            label="Map: tap to place the centre of a new service area"
            className="h-80"
          />
          <div className="space-y-5">
            <p className="text-sm text-ink-soft">{picked ? `Centre: ${picked.lat.toFixed(4)}, ${picked.lng.toFixed(4)}` : 'Tap the map to place the centre of an area.'}</p>
            <Field label="Area name" hint="e.g. Westlands, Karen, Kilimani">
              <TextInput value={name} onChange={setName} maxLength={60} />
            </Field>
            <Field label="Radius (km)">
              <NumberInput value={radius} onChange={setRadius} min={1} step={1} />
            </Field>
            <button type="button" className={smallBtn} onClick={add} disabled={!picked || !name.trim() || !(radius > 0) || areas.length >= 30}>
              Add area
            </button>
          </div>
        </div>
      )}
      {areas.length > 0 && (
        <ul className="mt-8 divide-y divide-line border-y border-line text-sm">
          {areas.map((a, i) => (
            <li key={`${a.name}-${i}`} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span>
                {a.name} <span className="text-ink-soft tabular-nums">· {a.radiusKm} km around {a.lat}, {a.lng}</span>
              </span>
              <button type="button" className={smallBtn} onClick={() => setAreas((x) => x.filter((_, j) => j !== i))} aria-label={`Remove ${a.name}`}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </EditorCard>
  )
}
