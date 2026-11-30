import { animate, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import type { DesignConcept } from '../../data/concepts'

export type Mix = { concept: DesignConcept; pct: number }[]

/** A number that counts up (or down) to its new value; jumps straight there with reduced motion. */
export function CountUp({ value, className = '' }: { value: number; className?: string }) {
  const reduce = useReducedMotion()
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    if (reduce) {
      from.current = value
      return
    }
    const c = animate(from.current, value, { duration: 0.7, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setShown(Math.round(v)) })
    from.current = value
    return () => c.stop()
  }, [value, reduce])
  return <span className={`tabular-nums ${className}`}>{reduce ? value : shown}</span>
}

/**
 * "Your style is 70% Warm minimalism": a live meter of the visitor's style mix
 * that moves with every tap. Each segment takes its collection's accent colour.
 */
export function TasteMeter({ mix, tone = 'dark', className = '', empty = 'Tap a few rooms and your style mix appears here.' }: { mix: Mix; tone?: 'dark' | 'light'; className?: string; empty?: string }) {
  const reduce = useReducedMotion()
  const top = mix[0]
  const soft = tone === 'light' ? 'text-ivory/75' : 'text-ink-soft'
  return (
    <div className={className}>
      <p className={`text-[0.7rem] font-semibold uppercase tracking-[0.22em] ${soft}`}>Your style meter</p>
      <p className="mt-2 font-display text-[clamp(1.5rem,2.6vw,2.1rem)] leading-tight" aria-live="polite" aria-atomic="true">
        {top ? (
          <>
            You&rsquo;re <CountUp value={top.pct} />% <em>{top.concept.style}</em>
          </>
        ) : (
          <span className={`font-sans text-sm ${soft}`}>{empty}</span>
        )}
      </p>
      <div className={`mt-4 flex h-2.5 w-full overflow-hidden rounded-full ${tone === 'light' ? 'bg-ivory/15' : 'bg-espresso/10'}`} aria-hidden>
        {mix.map((m) => (
          <motion.span
            key={m.concept.slug}
            layout={!reduce}
            className="h-full first:rounded-l-full last:rounded-r-full"
            style={{ background: m.concept.scene.accent }}
            initial={reduce ? false : { width: 0 }}
            animate={{ width: `${m.pct}%` }}
            transition={{ duration: reduce ? 0 : 0.7, ease: [0.22, 1, 0.36, 1] }}
          />
        ))}
      </div>
      {mix.length > 1 && (
        <ul className={`mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs ${soft}`}>
          {mix.map((m) => (
            <li key={m.concept.slug} className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: m.concept.scene.accent }} aria-hidden />
              {m.pct}% {m.concept.style}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
