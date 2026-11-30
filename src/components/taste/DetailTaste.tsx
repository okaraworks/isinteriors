import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Hand, Heart } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import type { DesignConcept } from '../../data/concepts'
import { isDark } from '../../lib/color'
import { isPicked, rankConcepts, togglePick, useTaste, type TastePick } from '../../lib/taste'
import { MaterialSwatch } from '../art/MaterialSwatch'

/** A heart for one colour or material, with a small burst when it's loved. */
export function PickHeart({ pick, onDark = false, className = 'relative' }: { pick: TastePick; onDark?: boolean; className?: string }) {
  const t = useTaste()
  const reduce = useReducedMotion()
  const on = isPicked(t, pick.kind, pick.name)
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `Remove ${pick.name} from your picks` : `Love ${pick.name}`}
      onClick={() => togglePick(pick)}
      className={`grid h-10 w-10 place-items-center rounded-full transition-colors ${onDark ? 'bg-ivory/15 text-ivory hover:bg-ivory/25' : 'bg-white/70 text-espresso hover:bg-white'} ${className}`}
    >
      <motion.span key={on ? 'on' : 'off'} initial={reduce ? false : { scale: 0.5 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 600, damping: 14 }} aria-hidden>
        <Heart className="h-[18px] w-[18px]" strokeWidth={1.7} fill={on ? 'currentColor' : 'none'} />
      </motion.span>
      <AnimatePresence>
        {on && !reduce && (
          <>
            {Array.from({ length: 6 }, (_, i) => (
              <motion.span
                key={i}
                aria-hidden
                className="pointer-events-none absolute h-1.5 w-1.5 rounded-full bg-current"
                initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                animate={{ x: Math.cos((i / 6) * Math.PI * 2) * 22, y: Math.sin((i / 6) * Math.PI * 2) * 22, opacity: 0, scale: 0.4 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.55, ease: 'easeOut' }}
              />
            ))}
          </>
        )}
      </AnimatePresence>
    </button>
  )
}

const spots = [
  { left: '16%', top: '66%' },
  { left: '38%', top: '24%' },
  { left: '60%', top: '58%' },
  { left: '80%', top: '30%' },
  { left: '48%', top: '82%' },
]

/**
 * Press and hold (or tap with a keyboard) to lay the room's materials over the
 * photo as swatches, so visitors see what it's made of without scrolling.
 */
export function MaterialReveal({ concept }: { concept: DesignConcept }) {
  const reduce = useReducedMotion()
  const [held, setHeld] = useState(false)
  const [latched, setLatched] = useState(false)
  const on = held || latched
  return (
    <>
      <AnimatePresence>
        {on && (
          <motion.div className="pointer-events-none absolute inset-0 z-10 bg-espresso/35" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} aria-hidden>
            {concept.materials.slice(0, spots.length).map((m, i) => (
              <motion.span
                key={m.name}
                className="absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full bg-ivory/95 py-1 pl-1 pr-3 shadow-lg"
                style={spots[i]}
                initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ delay: reduce ? 0 : i * 0.06, type: 'spring', stiffness: 420, damping: 24 }}
              >
                <MaterialSwatch texture={m.texture} color={m.color} seed={concept.seed + i} className="h-9 w-9 overflow-hidden rounded-full" />
                <span className="text-left leading-tight">
                  <span className="block text-xs font-semibold">{m.name}</span>
                  <span className="hidden text-[0.65rem] text-ink-soft sm:block">{m.use}</span>
                </span>
              </motion.span>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      <button
        type="button"
        aria-pressed={on}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return
          setHeld(true)
        }}
        onPointerUp={() => setHeld(false)}
        onPointerLeave={() => setHeld(false)}
        onPointerCancel={() => setHeld(false)}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setLatched((v) => !v)
          }
        }}
        className="absolute bottom-4 left-4 z-20 inline-flex select-none items-center gap-2 rounded-full bg-ivory/95 px-4 py-2.5 text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-espresso shadow-lg [-webkit-touch-callout:none] [touch-action:none]"
      >
        <Hand className="h-4 w-4" aria-hidden />
        {on ? 'Materials shown' : 'Hold to see materials'}
      </button>
      <span className="sr-only" aria-live="polite">
        {on ? `Materials in this room: ${concept.materials.map((m) => m.name).join(', ')}` : ''}
      </span>
    </>
  )
}

/** Tap another collection to lay its palette beside this one. The visitor's favourite is suggested first. */
export function PaletteCompare({ concept }: { concept: DesignConcept }) {
  const t = useTaste()
  const reduce = useReducedMotion()
  const others = useMemo(() => rankConcepts(t).filter((c) => c.slug !== concept.slug), [t, concept.slug])
  const [other, setOther] = useState<DesignConcept | null>(null)
  const suggested = (t.scores[others[0]?.slug] ?? 0) > 0 ? others[0] : null
  const strip = (c: DesignConcept, label: string) => (
    <div>
      <p className="mb-2 flex items-baseline justify-between text-xs">
        <span className="font-semibold uppercase tracking-[0.16em]">{label}</span>
        <span className="text-ink-soft">{c.style}</span>
      </p>
      <div className="flex h-16 overflow-hidden sm:h-20">
        {c.palette.map((p, i) => (
          <motion.span
            key={p.hex}
            className={`flex flex-1 items-end p-1.5 text-[0.6rem] leading-tight ${isDark(p.hex) ? 'text-ivory/85' : 'text-espresso/75'}`}
            style={{ background: p.hex }}
            initial={reduce ? false : { scaleY: 0, originY: 1 }}
            animate={{ scaleY: 1 }}
            transition={{ delay: reduce ? 0 : i * 0.04, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            title={p.name}
          >
            <span className="hidden sm:inline">{p.name}</span>
          </motion.span>
        ))}
      </div>
    </div>
  )
  return (
    <div className="mt-10 border border-line p-5 sm:p-6">
      <p className="eyebrow">Compare palettes</p>
      <div className="no-scrollbar -mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Compare with another collection">
        {others.map((c) => (
          <button
            key={c.slug}
            type="button"
            aria-pressed={other?.slug === c.slug}
            onClick={() => setOther(other?.slug === c.slug ? null : c)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-colors ${other?.slug === c.slug ? 'border-espresso bg-espresso text-ivory' : 'border-line hover:border-espresso'}`}
          >
            <span className="flex overflow-hidden rounded-full" aria-hidden>
              {c.palette.slice(0, 3).map((p) => (
                <span key={p.hex} className="h-3.5 w-2" style={{ background: p.hex }} />
              ))}
            </span>
            {c.name}
            {suggested?.slug === c.slug && <span className="text-[0.6rem] uppercase tracking-[0.14em] opacity-70">· your taste</span>}
          </button>
        ))}
      </div>
      <AnimatePresence initial={false}>
        {other && (
          <motion.div key="cmp" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: reduce ? 0 : 0.35 }} className="overflow-hidden">
            <div className="mt-5 space-y-4">
              {strip(concept, concept.name)}
              <motion.div key={other.slug} initial={reduce ? false : { opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }}>
                {strip(other, other.name)}
              </motion.div>
              <Link to={`/designs/${other.slug}`} className="link-underline inline-block text-sm">
                Open {other.name}
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {!other && <p className="mt-3 text-xs text-ink-soft">Tap a collection to see its colours next to these.</p>}
    </div>
  )
}
