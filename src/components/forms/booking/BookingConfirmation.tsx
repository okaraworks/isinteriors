import { motion, useReducedMotion } from 'framer-motion'
import { CalendarPlus, MessageCircle, Phone, RotateCcw } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { useContent } from '../../../content/store'
import { conceptBySlug } from '../../../data/concepts'
import { whatsappLink } from '../../../lib/whatsapp'
import { BRAND_GOLD, Monogram } from '../../brand/Logo'
import { ButtonLink } from '../../ui/Button'
import { BriefCard, type Draft } from './BriefCard'
import { roomOptions } from './options'

/** An all-day .ics event the client can add to their own calendar (nothing is sent anywhere). */
function icsHref(d: Draft) {
  if (!d.date) return null
  const day = d.date.replace(/-/g, '')
  const next = new Date(`${d.date}T12:00:00`)
  next.setDate(next.getDate() + 1)
  const end = `${next.getFullYear()}${String(next.getMonth() + 1).padStart(2, '0')}${String(next.getDate()).padStart(2, '0')}`
  const what = d.type === 'site-visit' ? 'ISOE Interiors site visit (to be confirmed)' : 'ISOE Interiors consultation (to be confirmed)'
  const body = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ISOE Interiors//Booking//EN',
    'BEGIN:VEVENT',
    `UID:${day}-${Math.random().toString(36).slice(2)}@isoeinteriors`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART;VALUE=DATE:${day}`,
    `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${what}`,
    `LOCATION:${d.location.replace(/[,;\\]/g, (c) => `\\${c}`)}`,
    'DESCRIPTION:The studio will call to confirm the time.',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(body)}`
}

/** A gentle burst of brand-gold and taupe dots behind the mark. */
function Burst() {
  const reduce = useReducedMotion()
  const dots = useMemo(
    () =>
      Array.from({ length: 18 }, (_, k) => {
        const a = (k / 18) * Math.PI * 2
        const r = 70 + (k % 3) * 28
        return { x: Math.cos(a) * r, y: Math.sin(a) * r, c: k % 3 === 0 ? BRAND_GOLD : k % 3 === 1 ? '#c2a88c' : '#45382f', s: 4 + (k % 3) * 2, delay: 0.9 + (k % 6) * 0.04 }
      }),
    [],
  )
  if (reduce) return null
  return (
    <span className="pointer-events-none absolute left-1/2 top-1/2" aria-hidden>
      {dots.map((d, k) => (
        <motion.span
          key={k}
          className="absolute rounded-full"
          style={{ width: d.s, height: d.s, background: d.c, marginLeft: -d.s / 2, marginTop: -d.s / 2 }}
          initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
          animate={{ x: d.x, y: d.y, opacity: [0, 1, 0], scale: 1 }}
          transition={{ duration: 1.4, delay: d.delay, ease: [0.22, 1, 0.36, 1] }}
        />
      ))}
    </span>
  )
}

export function BookingConfirmation({ draft, estimate, mode, onReset }: { draft: Draft; estimate?: string; mode: 'firebase' | 'email' | 'demo'; onReset: () => void }) {
  const { site } = useContent()
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    ref.current?.focus({ preventScroll: true })
    ref.current?.closest('[data-booking]')?.scrollIntoView({ block: 'start' })
  }, [])

  const concept = conceptBySlug(draft.design)
  const rooms = draft.rooms.map((r) => roomOptions.find((o) => o.id === r)?.label).filter(Boolean) as string[]
  const first = draft.name.trim().split(/\s+/)[0]
  const when = draft.date ? new Date(`${draft.date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) : 'any day that suits the studio'
  const wa = whatsappLink(
    [
      `Hello ISOE Interiors, this is ${draft.name.trim()}. I just sent a ${draft.type === 'site-visit' ? 'site visit' : 'consultation'} request on your website.`,
      `${draft.propertyType}${rooms.length ? ` (${rooms.join(', ')})` : ''} in ${draft.location}.`,
      concept ? `Style: ${concept.name}.` : '',
      `Preferred day: ${when}.`,
    ]
      .filter(Boolean)
      .join(' '),
    site.whatsapp,
  )
  const ics = icsHref(draft)
  const tel = site.phone ? `tel:${site.phone.replace(/[^\d+]/g, '')}` : null

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} data-booking className="scroll-mt-24 space-y-8" role="status">
      <div className="relative overflow-hidden bg-espresso px-6 py-12 text-center text-ivory sm:px-12 sm:py-16">
        <span className="relative mx-auto block h-28 w-24">
          <Burst />
          <Monogram draw className="relative h-28 w-24 text-ivory" />
        </span>
        <p className="eyebrow mt-8 !text-beige">Request received</p>
        <h2 ref={ref} tabIndex={-1} className="mx-auto mt-4 max-w-md text-[clamp(2rem,6vw,3rem)] leading-[1.05] outline-none">
          Thank you{first ? `, ${first}` : ''}. <em className="text-beige">We&rsquo;ll be in touch.</em>
        </h2>
        <p className="mx-auto mt-4 max-w-md text-ivory/80">
          The studio will call or WhatsApp you on {draft.phone.trim()} to confirm {draft.type === 'site-visit' ? 'your visit' : 'your consultation'}.
        </p>
        <div className="mx-auto mt-8 grid max-w-md gap-3 sm:grid-cols-2">
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" className="flex h-12 items-center justify-center gap-2 bg-ivory px-5 text-[0.75rem] font-semibold uppercase tracking-[0.16em] text-espresso hover:bg-beige">
              <MessageCircle className="h-4 w-4" strokeWidth={1.6} aria-hidden /> Follow up on WhatsApp
            </a>
          )}
          {ics && (
            <a href={ics} download="isoe-interiors-visit.ics" className="flex h-12 items-center justify-center gap-2 border border-ivory/60 px-5 text-[0.75rem] font-semibold uppercase tracking-[0.16em] hover:bg-ivory hover:text-espresso">
              <CalendarPlus className="h-4 w-4" strokeWidth={1.6} aria-hidden /> Add to calendar
            </a>
          )}
          {!ics && tel && (
            <a href={tel} className="flex h-12 items-center justify-center gap-2 border border-ivory/60 px-5 text-[0.75rem] font-semibold uppercase tracking-[0.16em] hover:bg-ivory hover:text-espresso">
              <Phone className="h-4 w-4" strokeWidth={1.6} aria-hidden /> Call the studio
            </a>
          )}
        </div>
        {mode === 'demo' && <p className="mx-auto mt-6 inline-block border border-dashed border-ivory/40 px-4 py-2 text-xs text-ivory/80">Preview mode: the form backend is not connected here, so this request was not sent.</p>}
      </div>

      <ol className="grid gap-3 sm:grid-cols-3">
        {[
          ['We call you', 'To agree a time and anything we should know.'],
          [draft.type === 'site-visit' ? 'We visit' : 'We meet', draft.type === 'site-visit' ? 'Measure, photograph and listen.' : 'Talk through the space and your ideas.'],
          ['Your direction', 'A clear concept and next steps.'],
        ].map(([t, x], k) => (
          <li key={t} className="flex gap-3 border border-line bg-white p-4">
            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${k === 0 ? 'bg-espresso text-ivory' : 'border border-line text-taupe-ink'}`}>
              <span className="font-display">{k + 1}</span>
            </span>
            <span>
              <span className="block font-display text-xl leading-tight">{t}</span>
              <span className="mt-0.5 block text-[0.85rem] text-ink-soft">{x}</span>
            </span>
          </li>
        ))}
      </ol>

      <BriefCard draft={draft} conceptName={concept?.name} conceptStyle={concept?.style} palette={concept?.palette} rooms={rooms} estimate={estimate} />

      <div className="flex flex-col gap-3 sm:flex-row">
        <ButtonLink to="/designs">Explore our designs</ButtonLink>
        <button type="button" onClick={onReset} className="flex h-12 items-center justify-center gap-2 border border-espresso/30 px-6 text-[0.75rem] font-semibold uppercase tracking-[0.16em] hover:border-espresso">
          <RotateCcw className="h-4 w-4" strokeWidth={1.6} aria-hidden /> Send another request
        </button>
      </div>
    </motion.div>
  )
}
