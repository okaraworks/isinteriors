import { useState } from 'react'
import { RoomScene } from '../../art/RoomScene'
import { MaterialSwatch } from '../../art/MaterialSwatch'
import { builtInConcepts, type DesignConcept, type Material, type Swatch } from '../../../data/concepts'
import { FLOORS, OPENINGS, ROOMS, sceneFromPalette, TEXTURES } from '../../../content/designShape'
import { saveContent } from '../../../content/store'
import { EditorCard, Field, smallBtn, TextInput } from './fields'
import { MediaAdder, MediaThumb } from './MediaPicker'

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const move = <T,>(list: T[], i: number, d: number) => {
  const j = i + d
  if (j < 0 || j >= list.length) return list
  const next = [...list]
  ;[next[i], next[j]] = [next[j], next[i]]
  return next
}
const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60) || 'design'

interface Row {
  key: string
  d: DesignConcept
  /** Illustration colours follow the palette (new designs, or after "match"). */
  autoScene: boolean
}

let keySeq = 0
const toRow = (d: DesignConcept, autoScene = false): Row => ({ key: `r${keySeq++}`, d: structuredClone(d), autoScene })

function blankDesign(): DesignConcept {
  const palette: Swatch[] = [
    { name: 'Warm white', hex: '#F2ECE2' },
    { name: 'Oat', hex: '#E3D8C8' },
    { name: 'Oak', hex: '#CDB497' },
    { name: 'Taupe', hex: '#A78B70' },
    { name: 'Espresso', hex: '#45382F' },
  ]
  return {
    slug: '',
    number: '',
    name: '',
    style: '',
    tagline: '',
    summary: '',
    description: [],
    mood: [],
    palette,
    materials: [],
    keyPieces: [],
    suitedTo: [],
    scene: sceneFromPalette(palette),
    rooms: ['living', 'bedroom', 'dining', 'vignette'],
    seed: Math.floor(Math.random() * 900) + 100,
  }
}

/**
 * Design collections editor: add, edit, reorder, hide and delete the designs
 * shown on /designs, the home page rail and each /designs/<name> page.
 * Saved to Firestore `content/designs`.
 */
export function DesignsEditor({ initial, canSave, uid }: { initial: DesignConcept[]; canSave: boolean; uid?: string }) {
  const [rows, setRows] = useState<Row[]>(() => initial.map((d) => toRow(d)))
  const [open, setOpen] = useState<string | null>(null)
  const list = rows.map((r) => r.d)
  const dirty = !same(list, initial)

  const update = (key: string, patch: Partial<DesignConcept>) =>
    setRows((rs) =>
      rs.map((r) => {
        if (r.key !== key) return r
        const d = { ...r.d, ...patch }
        return { ...r, d: r.autoScene && patch.palette ? { ...d, scene: sceneFromPalette(d.palette) } : d }
      }),
    )

  const save = async () => {
    if (!rows.length) throw new Error('Keep at least one design, or the collections section would be empty.')
    const missing = rows.findIndex((r) => !r.d.name.trim())
    if (missing >= 0) throw new Error(`Design ${missing + 1} needs a name.`)
    if (rows.every((r) => r.d.hidden)) throw new Error('At least one design has to be shown on the site.')
    const used = new Set(rows.map((r) => r.d.slug).filter(Boolean))
    const items = rows.map(({ d }) => {
      let slug = d.slug
      if (!slug) {
        // New designs get a web address from their name; existing ones keep theirs so links keep working.
        const base = slugify(d.name)
        slug = base
        for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`
        used.add(slug)
      }
      return { ...d, slug, number: '', name: d.name.trim() }
    })
    await saveContent('designs', { items }, uid!)
    setRows((rs) => rs.map((r, i) => ({ ...r, d: { ...r.d, slug: items[i].slug } })))
  }

  const add = (d: DesignConcept) => {
    const row = toRow(d, true)
    setRows((rs) => [...rs, row])
    setOpen(row.key)
  }

  return (
    <EditorCard
      id="designs"
      title="Design collections"
      intro="The designs on the Designs page, the home page and each design’s own page, in this order. Click a design to edit it. Add a cover photo and it replaces the illustration; without photos the site draws rooms in the design’s colours."
      onSave={save}
      canSave={canSave}
      dirty={dirty}
    >
      <div className="flex flex-wrap gap-3">
        <button type="button" className={smallBtn} onClick={() => add(blankDesign())}>
          + New design
        </button>
        <button type="button" className={smallBtn} onClick={() => confirm('Put back the original eight designs? Nothing changes on the site until you press Save.') && setRows(builtInConcepts.map((d) => toRow(d)))}>
          Reset to the original designs
        </button>
      </div>
      <ol className="mt-6 divide-y divide-line border-y border-line">
        {rows.map((r, i) => {
          const d = r.d
          const label = d.name || 'Untitled design'
          return (
            <li key={r.key} className="py-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="h-10 w-10 shrink-0 overflow-hidden" aria-hidden>
                  <span className="grid h-full grid-cols-2">
                    {d.palette.slice(0, 4).map((s, k) => (
                      <span key={k} style={{ background: s.hex }} />
                    ))}
                  </span>
                </span>
                <button type="button" className="min-w-0 flex-1 basis-[calc(100%-3.25rem)] text-left sm:basis-auto" onClick={() => setOpen(open === r.key ? null : r.key)} aria-expanded={open === r.key}>
                  <span className={`font-display text-xl ${d.hidden ? 'text-ink-soft line-through' : ''}`}>{label}</span>
                  <span className="ml-3 text-xs uppercase tracking-[0.16em] text-ink-soft">
                    {d.style || 'No style yet'}
                    {d.cover ? ' · Photo cover' : ' · Illustration'}
                    {d.gallery?.length ? ` · ${d.gallery.length} photo${d.gallery.length > 1 ? 's' : ''}` : ''}
                    {d.hidden ? ' · Hidden' : ''}
                  </span>
                </button>
                <span className="ml-[3.25rem] flex flex-wrap gap-2 sm:ml-0">
                <button type="button" className={smallBtn} onClick={() => setRows((rs) => move(rs, i, -1))} disabled={i === 0} aria-label={`Move ${label} up`}>
                  ↑
                </button>
                <button type="button" className={smallBtn} onClick={() => setRows((rs) => move(rs, i, 1))} disabled={i === rows.length - 1} aria-label={`Move ${label} down`}>
                  ↓
                </button>
                <button type="button" className={smallBtn} onClick={() => update(r.key, { hidden: !d.hidden })} aria-label={`${d.hidden ? 'Show' : 'Hide'} ${label}`}>
                  {d.hidden ? 'Show' : 'Hide'}
                </button>
                <button type="button" className={smallBtn} onClick={() => add({ ...structuredClone(d), slug: '', name: `${d.name} copy`, hidden: true })} aria-label={`Copy ${label}`}>
                  Copy
                </button>
                <button type="button" className={smallBtn} onClick={() => confirm(`Delete “${label}”? It disappears from the site when you save.`) && setRows((rs) => rs.filter((x) => x.key !== r.key))}>
                  Delete
                </button>
                </span>
              </div>
              {open === r.key && <DesignForm row={r} onChange={(p) => update(r.key, p)} onMatchScene={() => setRows((rs) => rs.map((x) => (x.key === r.key ? { ...x, autoScene: true, d: { ...x.d, scene: sceneFromPalette(x.d.palette) } } : x)))} />}
            </li>
          )
        })}
      </ol>
      <p className="mt-4 text-xs text-ink-soft">Hidden designs stay here but don’t appear on the site. Copies start hidden so you can finish them first.</p>
    </EditorCard>
  )
}

/** Text that is stored as a list: one item per line, or comma-separated. Keeps the raw text while typing. */
function ListText({ value, onChange, sep, rows = 3, placeholder, maxLength }: { value: string[]; onChange: (v: string[]) => void; sep: 'line' | 'comma' | 'paragraph'; rows?: number; placeholder?: string; maxLength?: number }) {
  const join = sep === 'comma' ? ', ' : sep === 'line' ? '\n' : '\n\n'
  const [text, setText] = useState(value.join(join))
  const parse = (t: string) => (sep === 'comma' ? t.split(',') : sep === 'line' ? t.split('\n') : t.split(/\n\s*\n/)).map((x) => x.trim()).filter(Boolean)
  const change = (t: string) => {
    setText(t)
    onChange(parse(t))
  }
  if (sep === 'comma') return <input value={text} onChange={(e) => change(e.target.value)} placeholder={placeholder} maxLength={maxLength} className="field-input" />
  return <textarea value={text} onChange={(e) => change(e.target.value)} rows={rows} placeholder={placeholder} maxLength={maxLength} className="field-input resize-y" />
}

function Group({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="border-t border-line pt-6 sm:col-span-2">
      <legend className="eyebrow !text-espresso">{title}</legend>
      {hint && <p className="mt-1 text-xs text-ink-soft">{hint}</p>}
      <div className="mt-4">{children}</div>
    </fieldset>
  )
}

function DesignForm({ row, onChange, onMatchScene }: { row: Row; onChange: (p: Partial<DesignConcept>) => void; onMatchScene: () => void }) {
  const d = row.d
  const setSwatch = (i: number, p: Partial<Swatch>) => onChange({ palette: d.palette.map((s, k) => (k === i ? { ...s, ...p } : s)) })
  const setMaterial = (i: number, p: Partial<Material>) => onChange({ materials: d.materials.map((m, k) => (k === i ? { ...m, ...p } : m)) })
  const rooms = [...d.rooms, 'living', 'bedroom', 'dining', 'vignette'].slice(0, 4) as DesignConcept['rooms']
  const setRoom = (i: number, room: DesignConcept['rooms'][number]) => onChange({ rooms: rooms.map((x, k) => (k === i ? room : x)) })

  return (
    <div className="mt-6 grid gap-6 sm:grid-cols-2 sm:pl-[3.25rem]">
      <Field label="Name" hint={d.slug ? `Page address: /designs/${d.slug}` : 'The page address is made from the name when you save.'}>
        <TextInput value={d.name} onChange={(v) => onChange({ name: v })} maxLength={80} placeholder="e.g. Quiet Ivory" />
      </Field>
      <Field label="Style" hint="A few words, e.g. Warm minimalism">
        <TextInput value={d.style} onChange={(v) => onChange({ style: v })} maxLength={60} />
      </Field>
      <Field label="Tagline" hint="One line under the name on the design page.">
        <TextInput value={d.tagline} onChange={(v) => onChange({ tagline: v })} maxLength={160} />
      </Field>
      <Field label="Short summary" hint="Shown on the Designs page and in Google results.">
        <textarea value={d.summary} onChange={(e) => onChange({ summary: e.target.value })} rows={2} maxLength={400} className="field-input resize-y" />
      </Field>
      <div className="sm:col-span-2">
        <Field label="Description" hint="Leave an empty line between paragraphs. The first paragraph is shown large.">
          <ListText value={d.description} onChange={(v) => onChange({ description: v })} sep="paragraph" rows={6} />
        </Field>
      </div>
      <Field label="Mood words" hint="Separate with commas, e.g. Calm, Tonal, Light-filled">
        <ListText value={d.mood} onChange={(v) => onChange({ mood: v })} sep="comma" />
      </Field>
      <Field label="Suited to" hint="Separate with commas. Words like living, bedroom, kitchen, hotel or office sort it into the Designs page filters.">
        <ListText value={d.suitedTo} onChange={(v) => onChange({ suitedTo: v })} sep="comma" placeholder="e.g. Living spaces, Bedrooms, Apartments" />
      </Field>

      <Group title="Photos" hint="Optional. Upload from your phone or computer. The cover is used on cards and at the top of the design page; gallery photos replace the illustrated rooms.">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-soft">Cover</p>
        <div className="mt-3 flex flex-wrap items-start gap-6">
          {d.cover && <MediaThumb media={d.cover} label={`${d.name} cover`} onRemove={() => onChange({ cover: undefined })} />}
          <MediaAdder label={d.cover ? 'replace cover' : 'cover'} onAdd={(m) => onChange({ cover: { ...m, alt: d.name } })} />
        </div>
        <p className="mt-6 text-xs font-semibold uppercase tracking-[0.16em] text-ink-soft">Gallery</p>
        {(d.gallery?.length ?? 0) > 0 && (
          <div className="mt-3 flex gap-4 overflow-x-auto pb-2">
            {d.gallery!.map((m, k) => (
              <MediaThumb
                key={m.url + k}
                media={m}
                label={`${d.name} photo ${k + 1}`}
                onMove={(dir) => onChange({ gallery: move(d.gallery!, k, dir) })}
                onRemove={() => onChange({ gallery: d.gallery!.filter((_, n) => n !== k) })}
              />
            ))}
          </div>
        )}
        <div className="mt-3">
          <MediaAdder label="gallery photo" onAdd={(m) => onChange({ gallery: [...(d.gallery ?? []), { ...m, alt: d.name }].slice(0, 24) })} />
        </div>
      </Group>

      <Group title="Colour palette" hint="Up to 8 colours, lightest to darkest reads best.">
        <ul className="grid gap-3 sm:grid-cols-2">
          {d.palette.map((s, i) => (
            <li key={i} className="flex items-center gap-2">
              <input type="color" value={s.hex} onChange={(e) => setSwatch(i, { hex: e.target.value.toUpperCase() })} aria-label={`Colour ${i + 1}`} className="h-10 w-12 shrink-0 cursor-pointer border border-line bg-white p-0.5" />
              <input value={s.name} onChange={(e) => setSwatch(i, { name: e.target.value })} maxLength={40} placeholder="Colour name" aria-label={`Colour ${i + 1} name`} className="field-input !mt-0 min-w-0 flex-1" />
              <button type="button" className={smallBtn} onClick={() => onChange({ palette: move(d.palette, i, -1) })} disabled={i === 0} aria-label={`Move colour ${i + 1} earlier`}>
                ↑
              </button>
              <button type="button" className={smallBtn} onClick={() => onChange({ palette: d.palette.filter((_, k) => k !== i) })} aria-label={`Remove colour ${i + 1}`}>
                ✕
              </button>
            </li>
          ))}
        </ul>
        <button type="button" className={`${smallBtn} mt-4`} disabled={d.palette.length >= 8} onClick={() => onChange({ palette: [...d.palette, { name: '', hex: '#C8B49C' }] })}>
          + Add colour
        </button>
      </Group>

      <Group title="Materials & finishes" hint="Up to 10. The sample picture is drawn from the type and colour.">
        <ul className="grid gap-4 xl:grid-cols-2">
          {d.materials.map((m, i) => (
            <li key={i} className="border border-line p-4">
              <div className="flex items-center gap-3">
                <MaterialSwatch texture={m.texture} color={m.color} seed={d.seed + i} className="h-10 w-10 shrink-0" />
                <span className="min-w-0 flex-1 truncate font-display text-lg">{m.name || `Material ${i + 1}`}</span>
                <button type="button" className={smallBtn} onClick={() => onChange({ materials: move(d.materials, i, -1) })} disabled={i === 0} aria-label={`Move ${m.name || 'material'} up`}>
                  ↑
                </button>
                <button type="button" className={smallBtn} onClick={() => onChange({ materials: d.materials.filter((_, k) => k !== i) })} aria-label={`Remove ${m.name || 'material'}`}>
                  ✕
                </button>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Material">
                  <TextInput value={m.name} onChange={(v) => setMaterial(i, { name: v })} maxLength={60} placeholder="e.g. European oak" />
                </Field>
                <Field label="Finish">
                  <TextInput value={m.finish} onChange={(v) => setMaterial(i, { finish: v })} maxLength={60} placeholder="e.g. White oil, wide plank" />
                </Field>
                <Field label="Type and colour">
                  <span className="flex gap-2">
                    <select value={m.texture} onChange={(e) => setMaterial(i, { texture: e.target.value as Material['texture'] })} className="field-input min-w-0 flex-1">
                      {TEXTURES.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                    <input type="color" value={m.color} onChange={(e) => setMaterial(i, { color: e.target.value.toUpperCase() })} aria-label={`${m.name || 'Material'} colour`} className="mt-1 h-auto w-12 shrink-0 cursor-pointer border border-line bg-white p-0.5" />
                  </span>
                </Field>
                <Field label="Used for">
                  <TextInput value={m.use} onChange={(v) => setMaterial(i, { use: v })} maxLength={80} placeholder="e.g. Floors and joinery" />
                </Field>
              </div>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className={`${smallBtn} mt-4`}
          disabled={d.materials.length >= 10}
          onClick={() => onChange({ materials: [...d.materials, { name: '', finish: '', texture: 'wood', color: d.palette[2]?.hex ?? '#C8B49C', use: '' }] })}
        >
          + Add material
        </button>
      </Group>

      <Group title="Key pieces" hint="One per line, e.g. Low linen sofa.">
        <ListText value={d.keyPieces} onChange={(v) => onChange({ keyPieces: v.slice(0, 8) })} sep="line" rows={4} />
      </Group>

      <Group title="Illustration" hint={d.cover || d.gallery?.length ? 'Used where a photo isn’t set (for example the style finder and room pictures without photos).' : 'Until you add photos, the site draws these rooms in the design’s colours.'}>
        <div className="grid gap-6 lg:grid-cols-[1fr_16rem]">
          <div className="grid content-start gap-4 sm:grid-cols-2">
            {rooms.map((room, i) => (
              <Field key={i} label={i === 0 ? 'Main room' : `Room ${i + 1}`}>
                <select value={room} onChange={(e) => setRoom(i, e.target.value as DesignConcept['rooms'][number])} className="field-input">
                  {ROOMS.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.label}
                    </option>
                  ))}
                </select>
              </Field>
            ))}
            <Field label="Floor">
              <select value={d.floor ?? ''} onChange={(e) => onChange({ floor: (e.target.value || undefined) as DesignConcept['floor'] })} className="field-input">
                {FLOORS.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Windows and openings">
              <select value={d.opening ?? ''} onChange={(e) => onChange({ opening: (e.target.value || undefined) as DesignConcept['opening'] })} className="field-input">
                {OPENINGS.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div>
            <div className="relative aspect-[4/5] overflow-hidden bg-beige">
              <RoomScene room={rooms[0]} palette={d.scene} floor={d.floor} opening={d.opening} seed={d.seed} title={`${d.name || 'Design'} illustration preview`} className="absolute inset-0 h-full w-full" />
            </div>
            {row.autoScene ? (
              <p className="mt-2 text-xs text-ink-soft">Colours follow the palette.</p>
            ) : (
              <button type="button" className={`${smallBtn} mt-3`} onClick={onMatchScene}>
                Match colours to the palette
              </button>
            )}
          </div>
        </div>
      </Group>
    </div>
  )
}
