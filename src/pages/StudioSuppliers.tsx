import { useEffect, useMemo, useState } from 'react'
import { StudioShell } from '../components/studio/StudioShell'
import { Field, smallBtn, TextInput } from '../components/studio/content/fields'
import { downloadCsv, listAll, removeItem, saveItem } from '../lib/studioData'

export interface Supplier {
  name: string
  category: string
  contactPerson: string
  phone: string
  whatsapp: string
  email: string
  website: string
  location: string
  priceNotes: string
  leadTime: string
  rating: number
  preferred: boolean
  notes: string
}
type Row = Supplier & { id: string }

const CATEGORIES = ['Furniture', 'Upholstery & fabrics', 'Joinery & carpentry', 'Lighting', 'Tiles & stone', 'Flooring', 'Paint & finishes', 'Wallpaper', 'Curtains & blinds', 'Kitchen & bath', 'Hardware & fittings', 'Art & decor', 'Plants', 'Glass & mirrors', 'Metalwork', 'Electrical', 'Plumbing', 'Contractor', 'Transport', 'Other']

const blank: Supplier = { name: '', category: 'Furniture', contactPerson: '', phone: '', whatsapp: '', email: '', website: '', location: '', priceNotes: '', leadTime: '', rating: 0, preferred: false, notes: '' }

const SAMPLE: Row[] = [
  { ...blank, id: 's1', name: 'Example Joinery Workshop', category: 'Joinery & carpentry', location: 'Industrial Area', priceNotes: 'Sample entry: replace with your own', leadTime: '3–4 weeks', rating: 4, preferred: true },
  { ...blank, id: 's2', name: 'Example Lighting House', category: 'Lighting', location: 'Westlands', priceNotes: 'Sample entry', leadTime: '1 week', rating: 3 },
]

const pick = (r: Partial<Supplier>): Supplier => Object.fromEntries((Object.keys(blank) as (keyof Supplier)[]).map((k) => [k, r[k] ?? blank[k]])) as unknown as Supplier
const waLink = (n: string) => `https://wa.me/${n.replace(/\D/g, '')}`
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n)

/** Admin-only supplier directory (Firestore `suppliers`, admins only). */
export default function StudioSuppliers() {
  return (
    <StudioShell title="Suppliers" preview={<Directory live={false} />}>
      {() => <Directory live />}
    </StudioShell>
  )
}

function Directory({ live }: { live: boolean }) {
  const [rows, setRows] = useState<Row[]>(live ? [] : SAMPLE)
  const [loading, setLoading] = useState(live)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [onlyPreferred, setOnlyPreferred] = useState(false)
  const [sort, setSort] = useState<'name' | 'rating' | 'category'>('name')
  const [editing, setEditing] = useState<{ id: string | null; data: Supplier } | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      setRows(await listAll<Supplier>('suppliers'))
      setError(null)
    } catch {
      setError('Could not load suppliers. Check that this account is an admin and the latest rules are deployed.')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    if (live) void load()
  }, [live])

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase()
    return rows
      .filter((r) => (!cat || r.category === cat) && (!onlyPreferred || r.preferred))
      .filter((r) => !t || [r.name, r.category, r.contactPerson, r.location, r.notes, r.priceNotes, r.phone, r.email].join(' ').toLowerCase().includes(t))
      .sort((a, b) => (sort === 'rating' ? b.rating - a.rating || a.name.localeCompare(b.name) : sort === 'category' ? a.category.localeCompare(b.category) || a.name.localeCompare(b.name) : a.name.localeCompare(b.name)))
  }, [rows, q, cat, onlyPreferred, sort])

  const save = async () => {
    if (!editing) return
    const d = { ...pick(editing.data), name: editing.data.name.trim(), rating: Math.max(0, Math.min(5, Math.round(editing.data.rating))) }
    if (!d.name) return setError('Give the supplier a name.')
    if (!live) {
      setRows((r) => (editing.id ? r.map((x) => (x.id === editing.id ? { ...d, id: x.id } : x)) : [...r, { ...d, id: crypto.randomUUID() }]))
      return setEditing(null)
    }
    try {
      await saveItem('suppliers', editing.id, d as unknown as Record<string, unknown>)
      setEditing(null)
      await load()
    } catch {
      setError('Could not save. Try again.')
    }
  }
  const remove = async (r: Row) => {
    if (!window.confirm(`Delete ${r.name}?`)) return
    if (live) await removeItem('suppliers', r.id).catch(() => setError('Could not delete.'))
    setRows((x) => x.filter((y) => y.id !== r.id))
  }
  const exportCsv = () => {
    const cols: (keyof Supplier)[] = ['name', 'category', 'contactPerson', 'phone', 'whatsapp', 'email', 'website', 'location', 'priceNotes', 'leadTime', 'rating', 'preferred', 'notes']
    downloadCsv(`isoe-suppliers-${new Date().toISOString().slice(0, 10)}.csv`, [cols, ...shown.map((r) => cols.map((c) => r[c]))])
  }

  return (
    <div className="space-y-8">
      {!live && <p className="border border-dashed border-taupe px-5 py-4 text-sm text-ink-soft">Preview with sample entries. Live, this list is private to studio admins.</p>}
      <div className="flex flex-wrap items-end gap-4">
        <label className="min-w-[14rem] flex-1">
          <span className="eyebrow">Search</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, area, notes…" className="field-input" />
        </label>
        <label>
          <span className="eyebrow">Category</span>
          <select value={cat} onChange={(e) => setCat(e.target.value)} className="field-input">
            <option value="">All</option>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="eyebrow">Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="field-input">
            <option value="name">Name</option>
            <option value="rating">Rating</option>
            <option value="category">Category</option>
          </select>
        </label>
        <label className="flex items-center gap-2 pb-2 text-sm">
          <input type="checkbox" checked={onlyPreferred} onChange={(e) => setOnlyPreferred(e.target.checked)} /> Preferred only
        </label>
        <div className="flex gap-2 pb-1">
          <button type="button" className={smallBtn} onClick={() => setEditing({ id: null, data: { ...blank } })}>
            Add supplier
          </button>
          <button type="button" className={smallBtn} onClick={exportCsv} disabled={!shown.length}>
            Export CSV
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-[#9a3b2e]">
          {error}
        </p>
      )}
      {editing && <SupplierForm value={editing.data} onChange={(data) => setEditing({ ...editing, data })} onSave={() => void save()} onCancel={() => setEditing(null)} isNew={!editing.id} />}
      <p className="text-sm text-ink-soft" role="status">
        {loading ? 'Loading…' : `${shown.length} of ${rows.length} suppliers`}
      </p>
      <ul className="grid gap-4 md:grid-cols-2">
        {shown.map((r) => (
          <li key={r.id} className="border border-line bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">
                  {r.category}
                  {r.preferred && ' · Preferred'}
                </p>
                <h3 className="mt-1 font-display text-2xl">{r.name}</h3>
              </div>
              <span className="text-sm text-taupe" aria-label={`${r.rating} of 5`}>
                {stars(r.rating)}
              </span>
            </div>
            <dl className="mt-3 grid grid-cols-[7rem_1fr] gap-y-1 text-sm">
              {(
                [
                  ['Contact', r.contactPerson],
                  ['Location', r.location],
                  ['Prices', r.priceNotes],
                  ['Lead time', r.leadTime],
                  ['Notes', r.notes],
                ] as const
              )
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-ink-soft">{k}</dt>
                    <dd className="whitespace-pre-wrap">{v}</dd>
                  </div>
                ))}
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              {r.phone && (
                <a className={smallBtn} href={`tel:${r.phone.replace(/\s/g, '')}`}>
                  Call
                </a>
              )}
              {r.whatsapp && (
                <a className={smallBtn} href={waLink(r.whatsapp)} target="_blank" rel="noopener noreferrer">
                  WhatsApp
                </a>
              )}
              {r.email && (
                <a className={smallBtn} href={`mailto:${r.email}`}>
                  Email
                </a>
              )}
              {/^https:\/\//.test(r.website) && (
                <a className={smallBtn} href={r.website} target="_blank" rel="noopener noreferrer">
                  Website
                </a>
              )}
              <button type="button" className={smallBtn} onClick={() => setEditing({ id: r.id, data: pick(r) })}>
                Edit
              </button>
              <button type="button" className={smallBtn} onClick={() => void remove(r)}>
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

function SupplierForm({ value: v, onChange, onSave, onCancel, isNew }: { value: Supplier; onChange: (s: Supplier) => void; onSave: () => void; onCancel: () => void; isNew: boolean }) {
  const up = <K extends keyof Supplier>(k: K, x: Supplier[K]) => onChange({ ...v, [k]: x })
  return (
    <section aria-label={isNew ? 'New supplier' : 'Edit supplier'} className="border border-espresso bg-white p-5 sm:p-8">
      <h2 className="font-display text-3xl">{isNew ? 'New supplier' : `Edit ${v.name}`}</h2>
      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        <Field label="Name">
          <TextInput value={v.name} onChange={(x) => up('name', x)} maxLength={120} required />
        </Field>
        <Field label="Category">
          <select value={v.category} onChange={(e) => up('category', e.target.value)} className="field-input">
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Contact person">
          <TextInput value={v.contactPerson} onChange={(x) => up('contactPerson', x)} maxLength={120} />
        </Field>
        <Field label="Location" hint="Area or market, e.g. Industrial Area, Gikomba">
          <TextInput value={v.location} onChange={(x) => up('location', x)} maxLength={160} />
        </Field>
        <Field label="Phone">
          <TextInput type="tel" value={v.phone} onChange={(x) => up('phone', x)} maxLength={40} />
        </Field>
        <Field label="WhatsApp" hint="With country code, e.g. 2547…">
          <TextInput inputMode="numeric" value={v.whatsapp} onChange={(x) => up('whatsapp', x)} maxLength={20} />
        </Field>
        <Field label="Email">
          <TextInput type="email" value={v.email} onChange={(x) => up('email', x)} maxLength={160} />
        </Field>
        <Field label="Website" hint="Starts with https://">
          <TextInput type="url" value={v.website} onChange={(x) => up('website', x)} maxLength={300} />
        </Field>
        <Field label="Price notes" hint="e.g. KES 4,500/m² installed, 50% deposit">
          <TextInput value={v.priceNotes} onChange={(x) => up('priceNotes', x)} maxLength={300} />
        </Field>
        <Field label="Lead time">
          <TextInput value={v.leadTime} onChange={(x) => up('leadTime', x)} maxLength={60} />
        </Field>
        <Field label="Rating">
          <select value={v.rating} onChange={(e) => up('rating', Number(e.target.value))} className="field-input">
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n ? stars(n) : 'Not rated'}
              </option>
            ))}
          </select>
        </Field>
        <label className="flex items-center gap-2 self-end pb-2 text-sm">
          <input type="checkbox" checked={v.preferred} onChange={(e) => up('preferred', e.target.checked)} /> Preferred supplier
        </label>
        <div className="sm:col-span-2">
          <Field label="Notes" hint="Quality, reliability, what they're best for.">
            <textarea value={v.notes} onChange={(e) => up('notes', e.target.value)} rows={3} maxLength={4000} className="field-input resize-y" />
          </Field>
        </div>
      </div>
      <div className="mt-6 flex gap-3">
        <button type="button" onClick={onSave} className="bg-espresso px-5 py-3 text-[0.75rem] font-semibold uppercase tracking-[0.18em] text-ivory">
          Save supplier
        </button>
        <button type="button" className={smallBtn} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </section>
  )
}
