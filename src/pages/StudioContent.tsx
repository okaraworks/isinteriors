import type { User } from 'firebase/auth'
import { useEffect, useMemo, useState } from 'react'
import { REPO_ACTIONS_URL } from '../config/integrations'
import { setupChecklist, type ChecklistItem } from '../content/checklist'
import { defaultContent } from '../content/defaults'
import { loadContent, saveContent, useContent } from '../content/store'
import type { BudgetContent, ProjectContent, SiteContent } from '../content/types'
import type { Testimonial } from '../data/testimonials'
import { concepts } from '../data/concepts'
import { firebaseEnabled } from '../lib/firebase'
import { StudioShell } from '../components/studio/StudioShell'
import { EditorCard, Field, NumberInput, smallBtn, TextInput } from '../components/studio/content/fields'
import { MediaAdder, MediaThumb } from '../components/studio/content/MediaPicker'

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const move = <T,>(list: T[], i: number, d: number) => {
  const j = i + d
  if (j < 0 || j >= list.length) return list
  const next = [...list]
  ;[next[i], next[j]] = [next[j], next[i]]
  return next
}

/**
 * Studio content admin: a setup to-do list plus editors for contact details,
 * projects (with Cloudinary photos/video), testimonials and budget rates.
 * Edits are saved to Firestore `content/*` (admins only) and go live without a rebuild.
 */
export default function StudioContent() {
  return (
    <StudioShell title="Content" preview={<ContentAdmin user={null} />}>
      {(user) => <ContentAdmin user={user} />}
    </StudioShell>
  )
}

function ContentAdmin({ user }: { user: User | null }) {
  const content = useContent()
  const [loaded, setLoaded] = useState(!firebaseEnabled)
  useEffect(() => {
    if (!firebaseEnabled) return
    void loadContent(true).then(() => setLoaded(true))
  }, [])
  if (!loaded) return <p className="text-sm text-ink-soft">Loading content…</p>
  const canSave = !!user && firebaseEnabled
  return (
    <div className="space-y-10">
      <Checklist items={setupChecklist(content)} />
      {!canSave && <p className="border border-dashed border-taupe px-5 py-4 text-sm text-ink-soft">Preview only: editors are shown so you can see them, but saving needs the live site and a studio sign-in.</p>}
      <DetailsEditor key={`d-${content.source}`} initial={content.site} canSave={canSave} uid={user?.uid} />
      <ProjectsEditor key={`p-${content.source}`} initial={content.projects} canSave={canSave} uid={user?.uid} />
      <TestimonialsEditor key={`t-${content.source}`} initial={content.testimonials} canSave={canSave} uid={user?.uid} />
      <BudgetEditor key={`b-${content.source}`} initial={content.budget} canSave={canSave} uid={user?.uid} />
    </div>
  )
}

/* ─── Setup to-do list ─────────────────────────────────────────────── */

function Checklist({ items }: { items: ChecklistItem[] }) {
  const required = items.filter((i) => !i.optional)
  const doneCount = required.filter((i) => i.done).length
  const groups = ['Studio details', 'Portfolio', 'Pricing', 'Service keys'] as const
  return (
    <section id="setup" aria-labelledby="setup-t" className="border border-line bg-white p-5 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">To do</p>
          <h2 id="setup-t" className="mt-2 font-display text-3xl leading-tight">
            Site setup
          </h2>
        </div>
        <p className="text-sm tabular-nums text-ink-soft">
          {doneCount} of {required.length} essentials done
        </p>
      </div>
      <div className="mt-4 h-1.5 bg-beige/70" aria-hidden>
        <div className="h-full bg-taupe transition-[width] duration-700" style={{ width: `${(doneCount / Math.max(1, required.length)) * 100}%` }} />
      </div>
      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        {groups.map((g) => (
          <div key={g}>
            <h3 className="eyebrow !text-espresso">{g}</h3>
            {g === 'Service keys' && (
              <p className="mt-2 text-xs text-ink-soft">
                These are build-time settings, so they can&rsquo;t be edited here. Add each as a GitHub repository variable, then{' '}
                <a href={REPO_ACTIONS_URL} target="_blank" rel="noopener noreferrer" className="link-underline">
                  re-run the deploy ↗
                </a>
                .
              </p>
            )}
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {items
                .filter((i) => i.group === g)
                .map((i) => (
                  <li key={i.id} className="flex items-start gap-3 py-3 text-sm">
                    <span aria-hidden className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[0.75rem] ${i.done ? 'bg-espresso text-ivory' : 'border border-taupe text-transparent'}`}>
                      ✓
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="font-medium">{i.label}</span>
                      <span className="sr-only">{i.done ? ' (done)' : ' (to do)'}</span>
                      {i.optional && <span className="ml-2 text-[0.75rem] uppercase tracking-[0.18em] text-ink-soft">Optional</span>}
                      {!i.done && <span className="mt-0.5 block text-xs text-ink-soft">{i.how}</span>}
                    </span>
                    {!i.done && (
                      <a href={i.href} {...(i.href.startsWith('#') ? {} : { target: '_blank', rel: 'noopener noreferrer' })} className="link-underline shrink-0 text-[0.75rem] font-semibold uppercase tracking-[0.18em]">
                        {i.href.startsWith('#') ? 'Edit' : 'Open ↗'}
                      </a>
                    )}
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}

/* ─── Studio details ───────────────────────────────────────────────── */

const CURRENCIES = [
  { code: 'KES', locale: 'en-KE', label: 'Kenyan shilling (KES)' },
  { code: 'USD', locale: 'en-US', label: 'US dollar (USD)' },
  { code: 'UGX', locale: 'en-UG', label: 'Ugandan shilling (UGX)' },
  { code: 'TZS', locale: 'en-TZ', label: 'Tanzanian shilling (TZS)' },
  { code: 'RWF', locale: 'en-RW', label: 'Rwandan franc (RWF)' },
  { code: 'NGN', locale: 'en-NG', label: 'Nigerian naira (NGN)' },
  { code: 'ZAR', locale: 'en-ZA', label: 'South African rand (ZAR)' },
  { code: 'GBP', locale: 'en-GB', label: 'British pound (GBP)' },
  { code: 'EUR', locale: 'en-IE', label: 'Euro (EUR)' },
  { code: 'AED', locale: 'en-AE', label: 'UAE dirham (AED)' },
]

function DetailsEditor({ initial, canSave, uid }: { initial: SiteContent; canSave: boolean; uid?: string }) {
  const [d, setD] = useState(initial)
  const [addr, setAddr] = useState(initial.address.join('\n'))
  const [lat, setLat] = useState(initial.location ? String(initial.location.lat) : '')
  const [lng, setLng] = useState(initial.location ? String(initial.location.lng) : '')
  const up = <K extends keyof SiteContent>(k: K, v: SiteContent[K]) => setD((x) => ({ ...x, [k]: v }))
  const latN = Number(lat)
  const lngN = Number(lng)
  const locValid = lat === '' && lng === '' ? true : lat !== '' && lng !== '' && Math.abs(latN) <= 90 && Math.abs(lngN) <= 180
  const next: SiteContent = {
    ...d,
    address: addr.split('\n').map((l) => l.trim()).filter(Boolean),
    location: lat !== '' && lng !== '' && locValid ? { lat: latN, lng: lngN } : null,
    whatsapp: d.whatsapp ? d.whatsapp.replace(/\D/g, '') : null,
  }
  const dirty = !same(next, initial) || !locValid
  const emailOk = !next.email || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(next.email)

  const save = async () => {
    if (!locValid) throw new Error('Map pin: enter both latitude (−90 to 90) and longitude (−180 to 180), or leave both empty.')
    if (!emailOk) throw new Error('That email address doesn’t look right.')
    await saveContent('site', { ...next, currencyConfirmed: true }, uid!)
  }

  return (
    <EditorCard id="details" title="Studio details" intro="Shown in the footer, on the booking page, the map and the WhatsApp button. Leave a field empty to hide it." onSave={save} canSave={canSave} dirty={dirty || !initial.currencyConfirmed}>
      <div className="grid gap-8 sm:grid-cols-2">
        <Field label="Phone" hint="As people should dial it, e.g. +254 706 529 548">
          <TextInput type="tel" value={d.phone ?? ''} onChange={(v) => up('phone', v || null)} autoComplete="off" />
        </Field>
        <Field label="WhatsApp number" hint="Country code + number, digits only, e.g. 254706529548">
          <TextInput inputMode="numeric" value={d.whatsapp ?? ''} onChange={(v) => up('whatsapp', v || null)} />
        </Field>
        <Field label="Email" hint={!emailOk ? <span className="text-[#9a3b2e]">Check this email address.</span> : undefined}>
          <TextInput type="email" value={d.email ?? ''} onChange={(v) => up('email', v || null)} />
        </Field>
        <Field label="Opening hours" hint='One line, e.g. "Mon–Fri 9am–6pm · Sat by appointment"'>
          <TextInput value={d.hours ?? ''} onChange={(v) => up('hours', v || null)} />
        </Field>
        <Field label="Address" hint="One line per row of the address.">
          <textarea value={addr} onChange={(e) => setAddr(e.target.value)} rows={3} className="field-input resize-y" />
        </Field>
        <div>
          <span className="eyebrow">Map pin</span>
          <div className="mt-1 grid grid-cols-2 gap-4">
            <label>
              <span className="sr-only">Latitude</span>
              <input value={lat} onChange={(e) => setLat(e.target.value)} placeholder="Latitude, e.g. -1.2864" inputMode="decimal" className="field-input" />
            </label>
            <label>
              <span className="sr-only">Longitude</span>
              <input value={lng} onChange={(e) => setLng(e.target.value)} placeholder="Longitude, e.g. 36.8172" inputMode="decimal" className="field-input" />
            </label>
          </div>
          <span className={`mt-1.5 block text-xs ${locValid ? 'text-ink-soft' : 'text-[#9a3b2e]'}`}>
            On{' '}
            <a href="https://www.openstreetmap.org" target="_blank" rel="noopener noreferrer" className="link-underline">
              openstreetmap.org ↗
            </a>{' '}
            right-click the studio → &ldquo;Show address&rdquo; and copy the two numbers.
          </span>
        </div>
        <Field label="Instagram handle" hint="Without the @">
          <TextInput value={d.instagram ?? ''} onChange={(v) => up('instagram', v.replace(/^@/, '') || null)} />
        </Field>
        <Field label="Currency" hint="Used by the budget estimator.">
          <select
            value={d.currency.code}
            onChange={(e) => {
              const c = CURRENCIES.find((x) => x.code === e.target.value)!
              up('currency', { code: c.code, locale: c.locale })
            }}
            className="field-input"
          >
            {!CURRENCIES.some((c) => c.code === d.currency.code) && <option value={d.currency.code}>{d.currency.code}</option>}
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </EditorCard>
  )
}

/* ─── Projects ─────────────────────────────────────────────────────── */

const CATEGORIES: ProjectContent['category'][] = ['Residential', 'Commercial', 'Hospitality']
const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .slice(0, 60) || 'project'

function blankProject(): ProjectContent {
  return { slug: '', title: '', category: 'Residential', type: '', year: String(new Date().getFullYear()), area: '', scope: '', conceptSlug: '', rooms: [], brief: '', gallery: [] }
}

function ProjectsEditor({ initial, canSave, uid }: { initial: ProjectContent[]; canSave: boolean; uid?: string }) {
  const [list, setList] = useState(initial)
  const [open, setOpen] = useState<number | null>(null)
  const dirty = !same(list, initial)
  const set = (i: number, p: Partial<ProjectContent>) => setList((l) => l.map((x, k) => (k === i ? { ...x, ...p, sample: false } : x)))

  const save = async () => {
    const missing = list.findIndex((p) => !p.title.trim())
    if (missing >= 0) throw new Error(`Project ${missing + 1} needs a title.`)
    const used = new Set<string>()
    const items = list.map((p) => {
      let slug = slugify(p.title)
      for (let n = 2; used.has(slug); n++) slug = `${slugify(p.title)}-${n}`
      used.add(slug)
      return { ...p, slug }
    })
    await saveContent('projects', { items }, uid!)
  }

  const samples = list.filter((p) => p.sample).length
  return (
    <EditorCard
      id="projects"
      title="Projects"
      intro="Your portfolio, in the order shown on the site. The first four appear on the home page. A project without a cover keeps the illustrated room."
      onSave={save}
      canSave={canSave}
      dirty={dirty}
    >
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className={smallBtn}
          onClick={() => {
            setList((l) => [blankProject(), ...l])
            setOpen(0)
          }}
        >
          + New project
        </button>
        {samples > 0 && (
          <button type="button" className={smallBtn} onClick={() => setList((l) => l.filter((p) => !p.sample))}>
            Remove {samples} sample project{samples > 1 ? 's' : ''}
          </button>
        )}
      </div>
      {list.length === 0 && <p className="mt-6 text-sm text-ink-soft">No projects. The portfolio section will be empty until you add one.</p>}
      <ol className="mt-6 divide-y divide-line border-y border-line">
        {list.map((p, i) => (
          <li key={i} className="py-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="w-6 text-sm tabular-nums text-ink-soft">{i + 1}</span>
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}>
                <span className="font-display text-xl">{p.title || 'Untitled project'}</span>
                <span className="ml-3 text-xs uppercase tracking-[0.16em] text-ink-soft">
                  {p.category}
                  {p.sample ? ' · Sample' : ''}
                  {p.cover ? ` · ${p.cover.type === 'video' ? 'Video' : 'Photo'} cover` : ' · No cover'}
                </span>
              </button>
              <button type="button" className={smallBtn} onClick={() => setList((l) => move(l, i, -1))} disabled={i === 0} aria-label={`Move ${p.title || 'project'} up`}>
                ↑
              </button>
              <button type="button" className={smallBtn} onClick={() => setList((l) => move(l, i, 1))} disabled={i === list.length - 1} aria-label={`Move ${p.title || 'project'} down`}>
                ↓
              </button>
              <button type="button" className={smallBtn} onClick={() => setList((l) => l.filter((_, k) => k !== i))}>
                Delete
              </button>
            </div>
            {open === i && (
              <div className="mt-6 grid gap-6 pl-0 sm:grid-cols-2 sm:pl-9">
                <Field label="Title">
                  <TextInput value={p.title} onChange={(v) => set(i, { title: v })} maxLength={80} />
                </Field>
                <Field label="Category">
                  <select value={p.category} onChange={(e) => set(i, { category: e.target.value as ProjectContent['category'] })} className="field-input">
                    {CATEGORIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Type" hint="e.g. Family home, full interior">
                  <TextInput value={p.type} onChange={(v) => set(i, { type: v })} maxLength={80} />
                </Field>
                <Field label="Year">
                  <TextInput value={p.year} onChange={(v) => set(i, { year: v })} maxLength={20} />
                </Field>
                <Field label="Area" hint="e.g. 180 m²">
                  <TextInput value={p.area} onChange={(v) => set(i, { area: v })} maxLength={40} />
                </Field>
                <Field label="Scope" hint="e.g. Full interior design, joinery, furnishing">
                  <TextInput value={p.scope} onChange={(v) => set(i, { scope: v })} maxLength={140} />
                </Field>
                <Field label="Short description">
                  <textarea value={p.brief} onChange={(e) => set(i, { brief: e.target.value })} rows={3} maxLength={400} className="field-input resize-y" />
                </Field>
                <Field label="Related design collection" hint="Optional. Links the project to one of the curated designs.">
                  <select value={p.conceptSlug} onChange={(e) => set(i, { conceptSlug: e.target.value })} className="field-input">
                    <option value="">None</option>
                    {concepts.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="sm:col-span-2">
                  <p className="eyebrow">Cover photo or video</p>
                  <div className="mt-3 flex flex-wrap items-start gap-6">
                    {p.cover && <MediaThumb media={p.cover} label={`${p.title} cover`} onRemove={() => set(i, { cover: undefined })} />}
                    <MediaAdder label={p.cover ? 'replace cover' : 'cover'} onAdd={(m) => set(i, { cover: { ...m, alt: p.title } })} />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <p className="eyebrow">Gallery</p>
                  {(p.gallery?.length ?? 0) > 0 && (
                    <div className="mt-3 flex gap-4 overflow-x-auto pb-2">
                      {p.gallery!.map((m, k) => (
                        <MediaThumb
                          key={m.url + k}
                          media={m}
                          label={`${p.title} image ${k + 1}`}
                          onMove={(d) => set(i, { gallery: move(p.gallery!, k, d) })}
                          onRemove={() => set(i, { gallery: p.gallery!.filter((_, n) => n !== k) })}
                        />
                      ))}
                    </div>
                  )}
                  <div className="mt-3">
                    <MediaAdder label="gallery item" onAdd={(m) => set(i, { gallery: [...(p.gallery ?? []), m].slice(0, 24) })} />
                  </div>
                </div>
              </div>
            )}
          </li>
        ))}
      </ol>
    </EditorCard>
  )
}

/* ─── Testimonials ─────────────────────────────────────────────────── */

function TestimonialsEditor({ initial, canSave, uid }: { initial: Testimonial[]; canSave: boolean; uid?: string }) {
  const [list, setList] = useState<Testimonial[]>(initial)
  const dirty = !same(list, initial)
  const set = (i: number, t: Partial<Testimonial>) => setList((l) => l.map((x, k) => (k === i ? { ...x, ...t } : x)))
  const save = async () => {
    const bad = list.findIndex((t) => !t.quote.trim() || !t.name.trim())
    if (bad >= 0) throw new Error(`Testimonial ${bad + 1} needs a quote and a name.`)
    const noConsent = list.findIndex((t) => !t.consent)
    if (noConsent >= 0) throw new Error(`Tick the permission box for testimonial ${noConsent + 1} (only publish quotes clients agreed to).`)
    await saveContent('testimonials', { items: list.map((t) => ({ ...t, quote: t.quote.trim(), name: t.name.trim(), project: t.project.trim() })) }, uid!)
  }
  return (
    <EditorCard id="testimonials" title="Testimonials" intro="Genuine client words only, with each client’s permission. The section shows a placeholder until at least one is saved." onSave={save} canSave={canSave} dirty={dirty}>
      <button type="button" className={smallBtn} onClick={() => setList((l) => [...l, { quote: '', name: '', project: '', consent: false }])}>
        + Add testimonial
      </button>
      <ol className="mt-6 space-y-8">
        {list.map((t, i) => (
          <li key={i} className="grid gap-5 border-t border-line pt-6 sm:grid-cols-2">
            <Field label={`Quote ${i + 1}`}>
              <textarea value={t.quote} onChange={(e) => set(i, { quote: e.target.value })} rows={3} maxLength={500} className="field-input resize-y" />
            </Field>
            <div className="space-y-5">
              <Field label="Client name" hint="As they agreed to be named, e.g. “Wanjiru K.”">
                <TextInput value={t.name} onChange={(v) => set(i, { name: v })} maxLength={80} />
              </Field>
              <Field label="Project" hint="e.g. Apartment, Kilimani">
                <TextInput value={t.project} onChange={(v) => set(i, { project: v })} maxLength={80} />
              </Field>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 sm:col-span-2">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={!!t.consent} onChange={(e) => set(i, { consent: e.target.checked })} className="h-4 w-4 accent-[#45382F]" />
                The client agreed to be quoted on the website
              </label>
              <span className="flex gap-2">
                <button type="button" className={smallBtn} onClick={() => setList((l) => move(l, i, -1))} disabled={i === 0} aria-label={`Move testimonial ${i + 1} up`}>
                  ↑
                </button>
                <button type="button" className={smallBtn} onClick={() => setList((l) => move(l, i, 1))} disabled={i === list.length - 1} aria-label={`Move testimonial ${i + 1} down`}>
                  ↓
                </button>
                <button type="button" className={smallBtn} onClick={() => setList((l) => l.filter((_, k) => k !== i))}>
                  Delete
                </button>
              </span>
            </div>
          </li>
        ))}
      </ol>
    </EditorCard>
  )
}

/* ─── Budget estimator ─────────────────────────────────────────────── */

function BudgetEditor({ initial, canSave, uid }: { initial: BudgetContent; canSave: boolean; uid?: string }) {
  const [b, setB] = useState(initial)
  const dirty = !same(b, initial)
  const currency = useContent().site.currency.code
  const invalid = useMemo(
    () =>
      [...b.projectTypes.map((r) => r.factor), ...b.scopes.map((r) => r.rate), ...b.finishes.map((r) => r.factor), b.designFeeShare.low, b.designFeeShare.high, b.rangeSpread].some((n) => !Number.isFinite(n) || n < 0) ||
      b.designFeeShare.low > b.designFeeShare.high,
    [b],
  )
  const save = async () => {
    if (invalid) throw new Error('Every rate and factor needs a number (0 or more), and the low fee can’t be above the high fee.')
    await saveContent('budget', b as unknown as Record<string, unknown>, uid!)
  }
  const row = <K extends 'projectTypes' | 'scopes' | 'finishes'>(k: K, i: number, patch: Partial<BudgetContent[K][number]>) => setB((x) => ({ ...x, [k]: x[k].map((r, n) => (n === i ? { ...r, ...patch } : r)) }))
  const pct = (n: number) => Math.round(n * 1000) / 10

  return (
    <EditorCard
      id="budget"
      title="Budget estimator"
      intro={
        <>
          Estimate = area (m²) × scope rate × project-type factor × finish factor, shown as a ± range. Rates are in <strong>{currency}</strong> per m² (change the currency under Studio details).
        </>
      }
      onSave={save}
      canSave={canSave}
      dirty={dirty}
    >
      <div className="grid gap-10 lg:grid-cols-3">
        <fieldset>
          <legend className="eyebrow !text-espresso">Scope rates ({currency}/m²)</legend>
          <div className="mt-4 space-y-5">
            {b.scopes.map((r, i) => (
              <div key={r.id} className="grid grid-cols-[1fr_7rem] items-end gap-3">
                <Field label="Label">
                  <TextInput value={r.label} onChange={(v) => row('scopes', i, { label: v })} maxLength={40} />
                </Field>
                <Field label="Rate">
                  <NumberInput value={r.rate} onChange={(v) => row('scopes', i, { rate: v })} step={10} />
                </Field>
              </div>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="eyebrow !text-espresso">Project-type factors</legend>
          <div className="mt-4 space-y-5">
            {b.projectTypes.map((r, i) => (
              <div key={r.id} className="grid grid-cols-[1fr_6rem] items-end gap-3">
                <Field label="Label">
                  <TextInput value={r.label} onChange={(v) => row('projectTypes', i, { label: v })} maxLength={40} />
                </Field>
                <Field label="× factor">
                  <NumberInput value={r.factor} onChange={(v) => row('projectTypes', i, { factor: v })} step={0.05} />
                </Field>
              </div>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="eyebrow !text-espresso">Finish factors</legend>
          <div className="mt-4 space-y-5">
            {b.finishes.map((r, i) => (
              <div key={r.id} className="grid grid-cols-[1fr_6rem] items-end gap-3">
                <Field label="Label">
                  <TextInput value={r.label} onChange={(v) => row('finishes', i, { label: v })} maxLength={40} />
                </Field>
                <Field label="× factor">
                  <NumberInput value={r.factor} onChange={(v) => row('finishes', i, { factor: v })} step={0.05} />
                </Field>
              </div>
            ))}
          </div>
        </fieldset>
      </div>
      <div className="mt-10 grid gap-6 sm:grid-cols-3">
        <Field label="Design fee, low (%)">
          <NumberInput value={pct(b.designFeeShare.low)} onChange={(v) => setB((x) => ({ ...x, designFeeShare: { ...x.designFeeShare, low: v / 100 } }))} step={0.5} />
        </Field>
        <Field label="Design fee, high (%)">
          <NumberInput value={pct(b.designFeeShare.high)} onChange={(v) => setB((x) => ({ ...x, designFeeShare: { ...x.designFeeShare, high: v / 100 } }))} step={0.5} />
        </Field>
        <Field label="Range shown (± %)">
          <NumberInput value={pct(b.rangeSpread)} onChange={(v) => setB((x) => ({ ...x, rangeSpread: v / 100 }))} step={1} />
        </Field>
      </div>
      <label className="mt-8 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={b.ratesConfirmed} onChange={(e) => setB((x) => ({ ...x, ratesConfirmed: e.target.checked }))} className="h-4 w-4 accent-[#45382F]" />
        These are our real rates (removes the &ldquo;placeholder rates&rdquo; item from the to-do list)
      </label>
      <button type="button" className={`${smallBtn} mt-6`} onClick={() => setB({ ...defaultContent.budget, ratesConfirmed: false })}>
        Reset to the original placeholder values
      </button>
    </EditorCard>
  )
}

