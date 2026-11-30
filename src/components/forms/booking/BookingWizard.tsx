import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, CalendarDays, Camera, Check, Home, MapPin, Palette, Send, Sparkles, User, Wallet, X, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { z } from 'zod'
import { useContent } from '../../../content/store'
import { conceptBySlug, concepts } from '../../../data/concepts'
import { allMoodItems } from '../../../data/moodboard'
import type { LatLng } from '../../../lib/geo'
import { submitInquiry, type InquiryType } from '../../../lib/inquiries'
import { trackFormStart, trackFormSubmit } from '../../../lib/stats'
import { rankConcepts, useTaste } from '../../../lib/taste'
import { Artwork } from '../../ui/Artwork'
import { ButtonLink } from '../../ui/Button'
import { LocationPicker } from '../LocationPicker'
import { BookingConfirmation } from './BookingConfirmation'
import { BriefCard, type Draft } from './BriefCard'
import { areaPresets, propertyOptions, roomOptions, scopeOptions } from './options'

const MAX_PHOTOS = 6
const MAX_PHOTO_MB = 10
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp']
const DRAFT_KEY = 'isoe:booking-draft'

const isoDay = (d: Date) => {
  const x = new Date(d)
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset())
  return x.toISOString().slice(0, 10)
}
const today = () => isoDay(new Date())

const emailOk = (v: string) => v === '' || z.email().safeParse(v).success
const phoneOk = (v: string) => /^\+?[\d\s().-]{7,}$/.test(v.trim()) && v.trim().length <= 40


const steps: { id: string; label: string; icon: LucideIcon; title: string; lede: string }[] = [
  { id: 'space', label: 'Space', icon: Home, title: 'Tell us about the space', lede: 'Choose the property and the rooms you have in mind.' },
  { id: 'style', label: 'Style', icon: Palette, title: 'Which direction feels right?', lede: 'Pick a studio collection to start from. You can change your mind on site.' },
  { id: 'budget', label: 'Budget', icon: Wallet, title: 'Scope and a budget hint', lede: 'A rough size and scope gives you an indicative range. It is only a starting point.' },
  { id: 'when', label: 'When', icon: CalendarDays, title: 'When and where?', lede: 'Choose a day that suits you. We will call to confirm a time.' },
  { id: 'you', label: 'You', icon: User, title: 'How do we reach you?', lede: 'Check your brief below, then send it to the studio.' },
]

function loadDraft(): Partial<Draft> {
  try {
    return JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? '{}') as Partial<Draft>
  } catch {
    return {}
  }
}

interface Props {
  initialType?: InquiryType
  design?: string
  moodboard?: string[]
  estimate?: string
}

/**
 * Five short, visual steps instead of one long form: space → style →
 * budget → date → details, with a live brief that becomes the mood summary.
 * The draft survives a refresh (session only); photos stay on the device
 * until the request is sent.
 */
export function BookingWizard({ initialType = 'site-visit', design, moodboard = [], estimate }: Props) {
  const reduce = useReducedMotion()
  const uid = useId()
  const { site, budget } = useContent()
  const taste = useTaste()
  const suggested = useMemo(() => rankConcepts(taste).filter((c) => (taste.scores[c.slug] ?? 0) > 0)[0]?.slug, [taste])

  const [d, setD] = useState<Draft>(() => ({
    propertyType: '',
    rooms: [],
    design: design && conceptBySlug(design) ? design : '',
    scope: 'refresh',
    sqm: 90,
    includeBudget: !estimate,
    date: '',
    location: '',
    name: '',
    phone: '',
    email: '',
    notes: '',
    ...loadDraft(),
    type: initialType,
    ...(design && conceptBySlug(design) ? { design } : {}),
  }))
  const set = (patch: Partial<Draft>) => {
    trackFormStart()
    setD((v) => ({ ...v, ...patch }))
  }
  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(d))
    } catch {
      /* private mode */
    }
  }, [d])

  const [prevType, setPrevType] = useState(initialType)
  if (prevType !== initialType) {
    setPrevType(initialType)
    setD((v) => ({ ...v, type: initialType }))
  }

  const [step, setStep] = useState(0)
  const [dir, setDir] = useState(1)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [pin, setPin] = useState<LatLng | null>(null)
  const [photos, setPhotos] = useState<{ file: File; url: string }[]>([])
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [consent, setConsent] = useState(false)
  const [honey, setHoney] = useState('')
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [progress, setProgress] = useState('')
  const [serverError, setServerError] = useState<string | null>(null)
  const [result, setResult] = useState<{ mode: 'firebase' | 'email' | 'demo'; draft: Draft; estimate?: string } | null>(null)
  const startedAt = useRef(0)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const firstRender = useRef(true)

  useEffect(() => {
    startedAt.current = Date.now()
  }, [])

  // Move focus (and the view) to the new step's heading, so screen readers and phones follow along.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    headingRef.current?.focus({ preventScroll: true })
    const top = topRef.current
    if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  }, [step, reduce])

  const photosRef = useRef(photos)
  useEffect(() => {
    photosRef.current = photos
  }, [photos])
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), [])

  // ----- Budget hint (same rates as the estimator on the home page) -----
  const fmt = useMemo(() => {
    try {
      return new Intl.NumberFormat(site.currency.locale, { style: 'currency', currency: site.currency.code, maximumFractionDigits: 0 })
    } catch {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
    }
  }, [site.currency.code, site.currency.locale])
  const budgetType = useMemo(() => {
    if (d.rooms.length === 1 && d.rooms[0] === 'kitchen') return 'kitchen'
    if (d.rooms.length === 1 && d.rooms[0] === 'bedroom') return 'bedroom'
    return propertyOptions.find((p) => p.id === d.propertyType)?.budgetType ?? 'residential'
  }, [d.rooms, d.propertyType])
  const hint = useMemo(() => {
    const t = budget.projectTypes.find((x) => x.id === budgetType) ?? budget.projectTypes[0]
    const s = budget.scopes.find((x) => x.id === d.scope) ?? budget.scopes[0]
    const f = budget.finishes[0]
    if (!t || !s || !f) return null
    const mid = d.sqm * s.rate * t.factor * f.factor
    const r = (n: number) => Math.round(n / 1000) * 1000
    return { low: r(mid * (1 - budget.rangeSpread)), high: r(mid * (1 + budget.rangeSpread)) }
  }, [budget, budgetType, d.scope, d.sqm])
  const scopeLabel = scopeOptions.find((s) => s.id === d.scope)?.label ?? ''
  const estimateText = estimate ?? (d.includeBudget && hint ? `${scopeLabel}, about ${d.sqm} m². Indicative ${fmt.format(hint.low)}–${fmt.format(hint.high)}` : undefined)

  const concept = conceptBySlug(d.design)
  const roomLabels = d.rooms.map((r) => roomOptions.find((o) => o.id === r)?.label).filter(Boolean) as string[]
  const moodItems = moodboard.map((m) => allMoodItems.find((i) => i.id === m)).filter(Boolean)

  // ----- Validation per step -----
  const validate = (s: number) => {
    const e: Record<string, string> = {}
    if (s === 0 && !d.propertyType) e.propertyType = 'Choose the type of property.'
    if (s === 3) {
      if (d.location.trim().length < 2) e.location = 'Tell us the area or town, for example Kilimani, Nairobi.'
      if (d.date && d.date < today()) e.date = 'Please choose today or a later date.'
    }
    if (s === 4) {
      if (d.name.trim().length < 2) e.name = 'Please enter your name.'
      if (!phoneOk(d.phone)) e.phone = 'Please enter a phone number we can call or WhatsApp.'
      if (!emailOk(d.email.trim())) e.email = 'Please check the email address, or leave it blank.'
      if (!consent) e.consent = 'Please agree so we can contact you about your visit.'
    }
    setErrors(e)
    const first = Object.keys(e)[0]
    if (first) requestAnimationFrame(() => document.getElementById(`${uid}-${first}`)?.focus())
    return !first
  }

  const goTo = (s: number) => {
    if (s > step) {
      for (let k = step; k < s; k++) if (!validate(k)) return setStep(k)
    } else setErrors({})
    setDir(s > step ? 1 : -1)
    setStep(s)
  }

  // ----- Photos -----
  const fileInput = useRef<HTMLInputElement>(null)
  const addFiles = (list: FileList | null) => {
    if (!list) return
    setPhotoError(null)
    const next = [...photos]
    for (const f of Array.from(list)) {
      if (!ACCEPTED.includes(f.type)) {
        setPhotoError(`${f.name}: please choose JPG, PNG or WebP images.`)
        continue
      }
      if (f.size > MAX_PHOTO_MB * 1024 * 1024) {
        setPhotoError(`${f.name} is larger than ${MAX_PHOTO_MB} MB.`)
        continue
      }
      if (next.length >= MAX_PHOTOS) {
        setPhotoError(`You can add up to ${MAX_PHOTOS} photos.`)
        break
      }
      if (!next.some((x) => x.file.name === f.name && x.file.size === f.size)) next.push({ file: f, url: URL.createObjectURL(f) })
    }
    setPhotos(next)
    if (fileInput.current) fileInput.current.value = ''
  }
  const removePhoto = (f: File) =>
    setPhotos((p) => {
      p.filter((x) => x.file === f).forEach((x) => URL.revokeObjectURL(x.url))
      return p.filter((x) => x.file !== f)
    })

  // ----- Submit -----
  const submit = async () => {
    if (!validate(4)) return
    const sentDraft = d
    if (honey || Date.now() - startedAt.current < 2500) {
      setResult({ mode: 'demo', draft: sentDraft, estimate: estimateText })
      setStatus('sent')
      return
    }
    setStatus('sending')
    setServerError(null)
    const brief = [
      roomLabels.length ? `Rooms: ${roomLabels.join(', ')}.` : '',
      concept ? `Style: ${concept.name} (${concept.style}).` : 'Style: not sure yet.',
      d.notes.trim(),
    ]
      .filter(Boolean)
      .join('\n')
    try {
      const r = await submitInquiry(
        {
          type: d.type,
          name: d.name,
          phone: d.phone,
          email: d.email.trim(),
          location: d.location,
          propertyType: d.propertyType,
          preferredDate: d.date,
          description: brief,
          design: concept?.slug,
          moodboard,
          estimate: estimateText,
          photos: photos.map((p) => p.file),
          pin,
          likes: taste.saved.map((s) => conceptBySlug(s)?.name).filter((n): n is string => !!n),
        },
        setProgress,
      )
      if (r.mode !== 'demo') trackFormSubmit(d.type)
      setResult({ mode: r.mode, draft: sentDraft, estimate: estimateText })
      setStatus('sent')
      photos.forEach((p) => URL.revokeObjectURL(p.url))
      setPhotos([])
      try {
        sessionStorage.removeItem(DRAFT_KEY)
      } catch {
        /* ignore */
      }
    } catch (e) {
      setStatus('idle')
      setServerError(e instanceof Error && e.message.startsWith('You have') ? e.message : 'Something went wrong sending your request. Please try again, or message the studio on WhatsApp.')
      if (import.meta.env.DEV) console.error(e)
    }
  }

  if (status === 'sent' && result) {
    return (
      <BookingConfirmation
        draft={result.draft}
        estimate={result.estimate}
        mode={result.mode}
        onReset={() => {
          setD((v) => ({ ...v, rooms: [], notes: '', date: '' }))
          setConsent(false)
          setStep(0)
          setStatus('idle')
          setResult(null)
          startedAt.current = Date.now()
        }}
      />
    )
  }

  const S = steps[step]
  const last = step === steps.length - 1
  const err = (k: string) =>
    errors[k] ? (
      <p id={`${uid}-${k}-error`} role="alert" className="mt-2 text-[0.85rem] text-[#9a3b2e]">
        {errors[k]}
      </p>
    ) : null

  // Next 14 days as tappable chips.
  const days = Array.from({ length: 14 }, (_, k) => {
    const x = new Date()
    x.setDate(x.getDate() + k + 1)
    return x
  })

  return (
    <div ref={topRef} data-booking className="scroll-mt-24">
      {/* Progress */}
      <nav aria-label="Booking steps" className="mb-8">
        <ol className="grid grid-cols-5 gap-1.5">
          {steps.map((s, k) => {
            const Icon = s.icon
            const done = k < step
            const on = k === step
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => goTo(k)}
                  aria-current={on ? 'step' : undefined}
                  aria-label={`Step ${k + 1} of ${steps.length}: ${s.label}${done ? ', done' : ''}`}
                  className="group flex w-full flex-col items-center gap-2"
                >
                  <span className={`relative h-1 w-full overflow-hidden ${done || on ? 'bg-espresso' : 'bg-espresso/15'}`} />
                  <span className={`flex items-center gap-1.5 text-[0.75rem] font-semibold uppercase tracking-[0.12em] ${on ? 'text-espresso' : done ? 'text-espresso/80' : 'text-ink-soft'}`}>
                    {done ? <Check className="h-3.5 w-3.5" strokeWidth={2} aria-hidden /> : <Icon className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden />}
                    <span className="max-[380px]:sr-only">{s.label}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      </nav>

      {/* Request type */}
      {step === 0 && (
        <div className="mb-8 grid grid-cols-2 border border-line" role="radiogroup" aria-label="I would like to">
          {(
            [
              ['site-visit', 'Site visit'],
              ['consultation', 'Consultation'],
            ] as const
          ).map(([v, label]) => (
            <label key={v} className={`relative flex min-h-12 cursor-pointer items-center justify-center px-3 text-center text-[0.75rem] font-semibold uppercase tracking-[0.16em] transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-4 ${d.type === v ? 'bg-espresso text-ivory has-[:focus-visible]:outline-ivory' : 'hover:bg-beige/50'}`}>
              <input type="radio" name={`${uid}-type`} value={v} checked={d.type === v} onChange={() => set({ type: v })} className="sr-only" />
              {label}
            </label>
          ))}
        </div>
      )}

      <AnimatePresence mode="wait" custom={dir} initial={false}>
        <motion.section
          key={S.id}
          aria-labelledby={`${uid}-h`}
          custom={dir}
          initial={reduce ? false : { opacity: 0, x: dir * 28 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, x: dir * -28 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
          <p className="eyebrow">
            Step {step + 1} of {steps.length}
          </p>
          <h2 ref={headingRef} id={`${uid}-h`} tabIndex={-1} className="mt-3 text-[clamp(1.9rem,5vw,2.8rem)] leading-[1.08] outline-none">
            {S.title}
          </h2>
          <p className="mt-3 max-w-lg text-ink-soft">{S.lede}</p>

          <div className="mt-8">
            {step === 0 && (
              <div className="space-y-10">
                <fieldset>
                  <legend className="text-sm font-medium">Property type</legend>
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4" id={`${uid}-propertyType`} tabIndex={-1} aria-describedby={errors.propertyType ? `${uid}-propertyType-error` : undefined}>
                    {propertyOptions.map((p) => (
                      <Tile key={p.id} name={`${uid}-property`} checked={d.propertyType === p.id} onChange={() => set({ propertyType: p.id })} icon={p.icon} label={p.label} />
                    ))}
                  </div>
                  {err('propertyType')}
                </fieldset>
                <fieldset>
                  <legend className="text-sm font-medium">
                    Rooms <span className="font-normal text-ink-soft">(choose any)</span>
                  </legend>
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {roomOptions.map((r) => {
                      const on = d.rooms.includes(r.id)
                      return (
                        <label key={r.id} className={`group relative block cursor-pointer overflow-hidden bg-beige outline-offset-2 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-espresso ${on ? 'ring-2 ring-espresso' : ''}`}>
                          <input type="checkbox" checked={on} onChange={() => set({ rooms: on ? d.rooms.filter((x) => x !== r.id) : [...d.rooms, r.id] })} className="sr-only" />
                          <img src={r.img} alt="" loading="lazy" decoding="async" width={360} height={450} className={`aspect-[4/3] w-full object-cover transition-transform duration-700 group-hover:scale-105 sm:aspect-[4/5] lg:aspect-[5/4] ${on ? 'scale-105' : ''}`} />
                          <span className="absolute inset-0 bg-gradient-to-t from-espresso/80 via-espresso/10 to-transparent" />
                          <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3 text-ivory">
                            <span className="text-sm font-medium leading-tight">{r.label}</span>
                            <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border transition-colors ${on ? 'border-ivory bg-ivory text-espresso' : 'border-ivory/70'}`} aria-hidden>
                              {on && <Check className="h-3.5 w-3.5" strokeWidth={2.4} />}
                            </span>
                          </span>
                        </label>
                      )
                    })}
                  </div>
                </fieldset>
              </div>
            )}

            {step === 1 && (
              <fieldset>
                <legend className="sr-only">Design collection</legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {concepts.map((c) => {
                    const on = d.design === c.slug
                    return (
                      <label key={c.slug} className={`group relative block cursor-pointer border bg-white outline-offset-2 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-espresso ${on ? 'border-espresso ring-1 ring-espresso' : 'border-line hover:border-espresso/40'}`}>
                        <input type="radio" name={`${uid}-design`} checked={on} onChange={() => set({ design: c.slug })} className="sr-only" />
                        <Artwork conceptSlug={c.slug} room="living" alt="" className="aspect-[4/3]" />
                        {suggested === c.slug && (
                          <span className="absolute left-2 top-2 inline-flex items-center gap-1 bg-ivory/95 px-2 py-1 text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-espresso">
                            <Sparkles className="h-3 w-3" strokeWidth={1.8} aria-hidden /> Your match
                          </span>
                        )}
                        <span className="block p-3">
                          <span className="flex items-center justify-between gap-2">
                            <span className="font-display text-xl leading-tight">{c.name}</span>
                            {on && <Check className="h-4 w-4 shrink-0" strokeWidth={2.2} aria-hidden />}
                          </span>
                          <span className="mt-0.5 block text-[0.8rem] text-ink-soft">{c.style}</span>
                          <span className="mt-2 flex gap-1" aria-hidden>
                            {c.palette.slice(0, 5).map((p) => (
                              <span key={p.hex} className="h-3 flex-1 border border-black/5" style={{ background: p.hex }} />
                            ))}
                          </span>
                        </span>
                      </label>
                    )
                  })}
                  <label className={`relative flex cursor-pointer flex-col items-center justify-center gap-2 border border-dashed p-4 text-center has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-espresso ${d.design === '' ? 'border-espresso bg-beige/40' : 'border-espresso/30'}`}>
                    <input type="radio" name={`${uid}-design`} checked={d.design === ''} onChange={() => set({ design: '' })} className="sr-only" />
                    <Sparkles className="h-6 w-6 text-taupe-ink" strokeWidth={1.4} aria-hidden />
                    <span className="font-display text-xl">Not sure yet</span>
                    <span className="text-[0.8rem] text-ink-soft">We will suggest a direction on site.</span>
                  </label>
                </div>
              </fieldset>
            )}

            {step === 2 && (
              <div className="space-y-10">
                {estimate ? (
                  <div className="border-l-2 border-taupe bg-beige/40 px-5 py-4 text-sm">
                    <p className="eyebrow">From your budget estimate</p>
                    <p className="mt-2">{estimate}</p>
                  </div>
                ) : (
                  <>
                    <fieldset>
                      <legend className="text-sm font-medium">Scope</legend>
                      <div className="mt-3 grid grid-cols-3 gap-2">
                        {scopeOptions.map((s) => (
                          <Tile key={s.id} name={`${uid}-scope`} checked={d.scope === s.id} onChange={() => set({ scope: s.id })} icon={s.icon} label={s.label} note={s.note} />
                        ))}
                      </div>
                    </fieldset>
                    <div>
                      <label htmlFor={`${uid}-sqm`} className="flex items-baseline justify-between text-sm font-medium">
                        Approximate size
                        <span className="font-display text-2xl tabular-nums">{d.sqm} m²</span>
                      </label>
                      <input id={`${uid}-sqm`} type="range" min={10} max={1000} step={5} value={d.sqm} onChange={(e) => set({ sqm: Number(e.target.value) })} className="mt-3 w-full accent-espresso" />
                      <div className="mt-3 flex flex-wrap gap-2">
                        {areaPresets.map((a) => (
                          <button key={a.label} type="button" onClick={() => set({ sqm: a.sqm })} aria-pressed={d.sqm === a.sqm} className={`min-h-10 border px-3 text-sm transition-colors ${d.sqm === a.sqm ? 'border-espresso bg-espresso text-ivory' : 'border-line hover:border-espresso/50'}`}>
                            {a.label} · {a.sqm} m²
                          </button>
                        ))}
                      </div>
                    </div>
                    {hint && (
                      <div className={`relative overflow-hidden bg-espresso p-6 text-ivory transition-opacity sm:p-8 ${d.includeBudget ? '' : 'opacity-50'}`} aria-live="polite">
                        <p className="eyebrow !text-beige">Indicative range</p>
                        <p className="mt-3 font-display text-[clamp(2rem,7vw,3rem)] leading-none tabular-nums">
                          {fmt.format(hint.low)} <span className="text-beige">– {fmt.format(hint.high)}</span>
                        </p>
                        <p className="mt-3 text-sm text-ivory/75">
                          {scopeLabel}, about {d.sqm} m². A planning guide only: your real budget is confirmed after the site visit.
                        </p>
                        <label className="mt-5 flex cursor-pointer items-center gap-3 text-sm">
                          <input type="checkbox" checked={d.includeBudget} onChange={(e) => set({ includeBudget: e.target.checked })} className="h-5 w-5 accent-[#c2a88c]" />
                          Share this range with the studio
                        </label>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {step === 3 && (
              <div className="space-y-10">
                <fieldset>
                  <legend className="text-sm font-medium">Preferred day</legend>
                  <div className="no-scrollbar -mx-4 mt-3 flex snap-x gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" id={`${uid}-date`} tabIndex={-1}>
                    <DayChip name={`${uid}-day`} checked={d.date === ''} onChange={() => set({ date: '' })} top="Any" big="✦" bottom="Flexible" />
                    {days.map((x) => {
                      const v = isoDay(x)
                      return (
                        <DayChip
                          key={v}
                          name={`${uid}-day`}
                          checked={d.date === v}
                          onChange={() => set({ date: v })}
                          top={x.toLocaleDateString('en-GB', { weekday: 'short' })}
                          big={String(x.getDate())}
                          bottom={x.toLocaleDateString('en-GB', { month: 'short' })}
                        />
                      )
                    })}
                  </div>
                  <label className="mt-4 flex flex-wrap items-center gap-3 text-sm text-ink-soft">
                    Another date:
                    <input type="date" min={today()} value={d.date} onChange={(e) => set({ date: e.target.value })} className="field-input !mt-0 !w-auto" aria-label="Choose another date" />
                  </label>
                  {err('date')}
                </fieldset>
                <div>
                  <label htmlFor={`${uid}-location`} className="flex items-center gap-2 text-sm font-medium">
                    <MapPin className="h-4 w-4 text-taupe-ink" strokeWidth={1.6} aria-hidden /> Property location
                  </label>
                  <input
                    id={`${uid}-location`}
                    value={d.location}
                    onChange={(e) => set({ location: e.target.value })}
                    autoComplete="address-level2"
                    placeholder="Area and town, e.g. Kilimani, Nairobi"
                    className="field-input"
                    aria-invalid={!!errors.location}
                    aria-describedby={errors.location ? `${uid}-location-error` : undefined}
                  />
                  {err('location')}
                </div>
                <LocationPicker value={pin} onChange={setPin} />
              </div>
            )}

            {step === 4 && (
              <div className="space-y-10">
                <div className="grid gap-x-6 gap-y-6 sm:grid-cols-2">
                  <Field id={`${uid}-name`} label="Your name" error={err('name')}>
                    <input id={`${uid}-name`} value={d.name} onChange={(e) => set({ name: e.target.value })} autoComplete="name" className="field-input" aria-invalid={!!errors.name} aria-describedby={errors.name ? `${uid}-name-error` : undefined} />
                  </Field>
                  <Field id={`${uid}-phone`} label="Phone or WhatsApp" error={err('phone')}>
                    <input id={`${uid}-phone`} type="tel" inputMode="tel" autoComplete="tel" placeholder="e.g. 0712 345 678" value={d.phone} onChange={(e) => set({ phone: e.target.value })} className="field-input" aria-invalid={!!errors.phone} aria-describedby={errors.phone ? `${uid}-phone-error` : undefined} />
                  </Field>
                  <Field id={`${uid}-email`} label="Email" optional error={err('email')}>
                    <input id={`${uid}-email`} type="email" autoComplete="email" value={d.email} onChange={(e) => set({ email: e.target.value })} className="field-input" aria-invalid={!!errors.email} aria-describedby={errors.email ? `${uid}-email-error` : undefined} />
                  </Field>
                  <Field id={`${uid}-notes`} label="Anything else?" optional>
                    <textarea id={`${uid}-notes`} rows={2} value={d.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Timing, what you would like to change…" className="field-input resize-y" />
                  </Field>
                </div>

                <div>
                  <input ref={fileInput} id={`${uid}-photos`} type="file" accept={ACCEPTED.join(',')} multiple className="sr-only" onChange={(e) => addFiles(e.target.files)} />
                  <label htmlFor={`${uid}-photos`} className="flex cursor-pointer items-center gap-4 border border-dashed border-espresso/30 p-4 transition-colors hover:border-espresso has-[:focus-visible]:outline has-[:focus-visible]:outline-2">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-beige text-espresso">
                      <Camera className="h-5 w-5" strokeWidth={1.5} aria-hidden />
                    </span>
                    <span>
                      <span className="block text-sm font-medium">
                        Add photos of the space <span className="font-normal text-ink-soft">(optional)</span>
                      </span>
                      <span className="block text-[0.8rem] text-ink-soft">
                        Up to {MAX_PHOTOS}, {MAX_PHOTO_MB} MB each. Location data is removed.
                      </span>
                    </span>
                  </label>
                  {photoError && (
                    <p role="alert" className="mt-2 text-[0.85rem] text-[#9a3b2e]">
                      {photoError}
                    </p>
                  )}
                  {photos.length > 0 && (
                    <ul className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
                      {photos.map(({ file: f, url }) => (
                        <li key={f.name + f.size} className="relative aspect-square overflow-hidden bg-beige">
                          <img src={url} alt={`Selected photo ${f.name}`} className="h-full w-full object-cover" />
                          <button type="button" onClick={() => removePhoto(f)} className="absolute right-1 top-1 grid h-8 w-8 place-items-center rounded-full bg-espresso/85 text-ivory" aria-label={`Remove ${f.name}`}>
                            <X className="h-4 w-4" strokeWidth={1.8} aria-hidden />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <BriefCard draft={d} conceptName={concept?.name} conceptStyle={concept?.style} palette={concept?.palette} rooms={roomLabels} estimate={estimateText} moodboard={moodItems.map((m) => m!.label)} onEdit={goTo} />

                {/* Honeypot: hidden from people and assistive tech */}
                <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                  <label>
                    Company
                    <input tabIndex={-1} autoComplete="off" value={honey} onChange={(e) => setHoney(e.target.value)} />
                  </label>
                </div>

                <div>
                  <label className="flex cursor-pointer items-start gap-3 text-sm text-ink-soft">
                    <input id={`${uid}-consent`} type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-espresso" aria-invalid={!!errors.consent} aria-describedby={errors.consent ? `${uid}-consent-error` : undefined} />
                    <span>
                      I agree that ISOE Interiors may store these details and contact me about this request. See the{' '}
                      <ButtonLink to="/privacy" variant="text" arrow={false} className="!inline !p-0 !text-sm !normal-case !tracking-normal">
                        privacy notice
                      </ButtonLink>
                      .
                    </span>
                  </label>
                  {err('consent')}
                </div>

                {serverError && (
                  <p role="alert" className="border-l-2 border-[#9a3b2e] bg-[#9a3b2e]/5 px-4 py-3 text-sm text-[#9a3b2e]">
                    {serverError}
                  </p>
                )}
              </div>
            )}
          </div>
        </motion.section>
      </AnimatePresence>

      {/* Step navigation: pinned to the bottom of the screen on phones (the page adds room for it). */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-line bg-ivory/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:static sm:mt-10 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        {step > 0 && (
          <button type="button" onClick={() => goTo(step - 1)} className="flex h-12 items-center gap-2 border border-espresso/25 px-4 text-[0.75rem] font-semibold uppercase tracking-[0.16em] hover:border-espresso">
            <ArrowLeft className="h-4 w-4" strokeWidth={1.6} aria-hidden />
            Back
          </button>
        )}
        {last ? (
          <button type="button" onClick={() => void submit()} disabled={status === 'sending'} className="flex h-12 flex-1 items-center justify-center gap-3 bg-espresso px-6 text-[0.75rem] font-semibold uppercase tracking-[0.16em] text-ivory transition-colors hover:bg-bronze disabled:opacity-60 sm:flex-none">
            {status === 'sending' ? progress || 'Sending…' : d.type === 'site-visit' ? 'Book my site visit' : 'Request my consultation'}
            <Send className="h-4 w-4" strokeWidth={1.6} aria-hidden />
          </button>
        ) : (
          <button type="button" onClick={() => goTo(step + 1)} className="flex h-12 flex-1 items-center justify-center gap-3 bg-espresso px-6 text-[0.75rem] font-semibold uppercase tracking-[0.16em] text-ivory transition-colors hover:bg-bronze sm:flex-none">
            {step === 1 && d.design === '' ? 'Skip for now' : 'Continue'}
            <ArrowRight className="h-4 w-4" strokeWidth={1.6} aria-hidden />
          </button>
        )}
      </div>
    </div>
  )
}

function Tile({ name, checked, onChange, icon: Icon, label, note }: { name: string; checked: boolean; onChange: () => void; icon: LucideIcon; label: string; note?: string }) {
  return (
    <label
      className={`relative flex min-h-[5.5rem] cursor-pointer flex-col items-center justify-center gap-2 border px-2 py-3 text-center outline-offset-2 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-espresso ${
        checked ? 'border-espresso bg-espresso text-ivory' : 'border-line bg-white hover:border-espresso/40'
      }`}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      <Icon className="h-6 w-6" strokeWidth={1.3} aria-hidden />
      <span className="text-sm font-medium leading-tight">{label}</span>
      {note && <span className={`text-[0.75rem] leading-tight ${checked ? 'text-ivory/80' : 'text-ink-soft'}`}>{note}</span>}
    </label>
  )
}

function DayChip({ name, checked, onChange, top, big, bottom }: { name: string; checked: boolean; onChange: () => void; top: string; big: string; bottom: string }) {
  return (
    <label
      className={`relative flex w-16 shrink-0 snap-start cursor-pointer flex-col items-center border py-2.5 outline-offset-2 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-espresso ${
        checked ? 'border-espresso bg-espresso text-ivory' : 'border-line bg-white hover:border-espresso/40'
      }`}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" aria-label={`${top} ${big} ${bottom}`} />
      <span className="text-[0.75rem] uppercase tracking-[0.1em] opacity-80" aria-hidden>
        {top}
      </span>
      <span className="font-display text-2xl leading-tight" aria-hidden>
        {big}
      </span>
      <span className="text-[0.75rem] opacity-80" aria-hidden>
        {bottom}
      </span>
    </label>
  )
}

function Field({ id, label, optional, error, children }: { id: string; label: string; optional?: boolean; error?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
        {optional && <span className="ml-1.5 font-normal text-ink-soft">(optional)</span>}
      </label>
      {children}
      {error}
    </div>
  )
}
