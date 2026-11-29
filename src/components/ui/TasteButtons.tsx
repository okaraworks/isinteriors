import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import type { MouseEvent } from 'react'
import { togglePass, toggleSave, useTaste } from '../../lib/taste'

const stop = (e: MouseEvent) => {
  e.preventDefault()
  e.stopPropagation()
}

/** Heart that saves a design to the visitor's taste profile, with a small pop. */
export function SaveButton({ slug, name, className = '', tone = 'light' }: { slug: string; name: string; className?: string; tone?: 'light' | 'dark' }) {
  const t = useTaste()
  const reduce = useReducedMotion()
  const saved = t.saved.includes(slug)
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? `Remove ${name} from saved designs` : `Save ${name} — we'll learn your taste`}
      title={saved ? 'Saved' : 'Save'}
      onClick={(e) => {
        stop(e)
        toggleSave(slug)
      }}
      className={`relative grid h-10 w-10 place-items-center rounded-full transition-colors ${tone === 'light' ? 'bg-ivory/90 text-espresso hover:bg-ivory' : 'border border-line text-espresso hover:border-espresso'} ${className}`}
      data-cursor={saved ? 'Saved' : 'Save'}
    >
      <motion.svg width="18" height="18" viewBox="0 0 24 24" aria-hidden key={saved ? 'on' : 'off'} initial={reduce ? false : { scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }}>
        <path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 6.9 4.5c2 0 3.6 1.1 5.1 3 1.5-1.9 3.1-3 5.1-3 3.5 0 5.5 3.5 4.2 6.8-1.8 4.6-9.3 9.2-9.3 9.2Z" fill={saved ? '#A0522D' : 'none'} stroke={saved ? '#A0522D' : 'currentColor'} strokeWidth="1.6" />
      </motion.svg>
      <AnimatePresence>
        {saved && !reduce && (
          <motion.span aria-hidden className="pointer-events-none absolute inset-0 rounded-full border border-[#A0522D]" initial={{ scale: 0.8, opacity: 0.8 }} animate={{ scale: 1.8, opacity: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }} />
        )}
      </AnimatePresence>
    </button>
  )
}

/** "Love it / Not for me" pair for a design page. */
export function TastePair({ slug, name }: { slug: string; name: string }) {
  const t = useTaste()
  const passed = t.passed.includes(slug)
  const saved = t.saved.includes(slug)
  const btn = 'inline-flex items-center gap-2 border px-4 py-2.5 text-[0.65rem] font-semibold uppercase tracking-[0.16em] transition-colors'
  return (
    <div className="flex flex-wrap items-center gap-3" role="group" aria-label={`Your reaction to ${name}`}>
      <button type="button" aria-pressed={saved} onClick={() => toggleSave(slug)} className={`${btn} ${saved ? 'border-[#A0522D] bg-[#A0522D] text-ivory' : 'border-line hover:border-espresso'}`}>
        ♥ {saved ? 'Saved' : 'Love it'}
      </button>
      <button type="button" aria-pressed={passed} onClick={() => togglePass(slug)} className={`${btn} ${passed ? 'border-espresso bg-espresso text-ivory' : 'border-line hover:border-espresso'}`}>
        {passed ? 'Noted' : 'Not for me'}
      </button>
    </div>
  )
}
