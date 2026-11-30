import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Check, RotateCcw, Share2, Sparkles } from 'lucide-react'
import { useMemo, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import { concepts, type DesignConcept } from '../../data/concepts'
import { notePick, tasteMix, useTaste } from '../../lib/taste'
import { Artwork } from '../ui/Artwork'
import { SectionHeading } from '../ui/SectionHeading'
import { openTasteDrawer } from './drawerBus'
import { TasteMeter } from './TasteMeter'

const roomLabel: Record<string, string> = { living: 'Living room', bedroom: 'Bedroom', kitchen: 'Kitchen', dining: 'Dining room', lobby: 'Reception', office: 'Workspace', bath: 'Bathroom', vignette: 'Detail' }

/** A quick tap on phones that support it, so a pick feels physical. */
const buzz = () => {
  try {
    navigator.vibrate?.(8)
  } catch {
    /* not supported */
  }
}

/**
 * "This or that": eight collections, seven quick picks, knockout style. Each
 * pick moves the visitor's style meter, and the last room standing is their match.
 * Tap a room, or use ← and → on a keyboard.
 */
export function ThisOrThat() {
  const reduce = useReducedMotion()
  const taste = useTaste()
  const mix = useMemo(() => tasteMix(taste), [taste])
  // Winners of each match, in order. Matches 0–3 are round one, 4–5 the semis, 6 the final.
  const [winners, setWinners] = useState<DesignConcept[]>([])
  const [chosen, setChosen] = useState<0 | 1 | null>(null)

  const total = concepts.length - 1
  const match = winners.length
  const done = match >= total
  const pair: [DesignConcept, DesignConcept] | null = done
    ? null
    : match < 4
      ? [concepts[match * 2], concepts[match * 2 + 1]]
      : match < 6
        ? [winners[(match - 4) * 2], winners[(match - 4) * 2 + 1]]
        : [winners[4], winners[5]]
  // A different room each round keeps it fresh: living rooms first, then bedrooms, then details.
  const roundIndex = match < 4 ? 0 : match < 6 ? 1 : 3

  const pick = (i: 0 | 1) => {
    if (!pair || chosen !== null) return
    setChosen(i)
    buzz()
    notePick(pair[i].slug, pair[1 - i].slug)
    setTimeout(
      () => {
        setWinners((w) => [...w, pair[i]])
        setChosen(null)
      },
      reduce ? 150 : 520,
    )
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') pick(0)
    if (e.key === 'ArrowRight') pick(1)
  }
  const champion = done ? winners[total - 1] : null

  return (
    <section id="this-or-that" aria-labelledby="tot-title" className="scroll-mt-20 bg-beige/40 py-20 sm:py-28">
      <div className="container-editorial">
        <SectionHeading
          eyebrow="This or that"
          id="tot-title"
          title={
            <>
              Not sure of your style?
              <br />
              <em className="text-taupe">Just pick a room.</em>
            </>
          }
          intro="Seven quick picks between two rooms. There are no wrong answers. Each tap teaches the site your taste, and the rooms you like rise to the top everywhere."
        />

        <div className="mt-10 grid gap-10 sm:mt-14 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <div className="flex items-center justify-between text-[0.75rem] font-semibold uppercase tracking-[0.2em] text-ink-soft">
              <span aria-live="polite">{done ? 'Your match' : `Pick ${match + 1} of ${total}${match === total - 1 ? ' · the final' : ''}`}</span>
              <span className="flex gap-1.5" aria-hidden>
                {Array.from({ length: total }, (_, i) => (
                  <span key={i} className={`h-1.5 w-5 rounded-full transition-colors duration-500 ${i < match ? 'bg-espresso' : i === match && !done ? 'bg-taupe' : 'bg-espresso/15'}`} />
                ))}
              </span>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              {pair ? (
                <motion.div
                  key={match}
                  role="group"
                  aria-label={`Which room do you prefer: ${pair[0].name} or ${pair[1].name}?`}
                  onKeyDown={onKey}
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
                  transition={{ duration: reduce ? 0.15 : 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="relative mt-5 grid grid-cols-2 gap-3 sm:gap-5"
                >
                  {pair.map((c, i) => {
                    const room = c.rooms[roundIndex % c.rooms.length]
                    const state = chosen === null ? 'idle' : chosen === i ? 'won' : 'lost'
                    return (
                      <motion.button
                        key={c.slug}
                        type="button"
                        onClick={() => pick(i as 0 | 1)}
                        disabled={chosen !== null}
                        aria-label={`${c.name}, ${c.style}`}
                        whileTap={reduce ? undefined : { scale: 0.97 }}
                        animate={reduce ? {} : { scale: state === 'won' ? 1.03 : state === 'lost' ? 0.94 : 1, opacity: state === 'lost' ? 0.35 : 1, rotate: state === 'lost' ? (i === 0 ? -2 : 2) : 0 }}
                        transition={{ type: 'spring', stiffness: 380, damping: 24 }}
                        className={`group relative block text-left outline-offset-4 disabled:cursor-default ${state === 'won' ? 'z-10' : ''}`}
                        data-cursor="Pick"
                      >
                        <span className={`relative block overflow-hidden ring-espresso transition-shadow duration-300 ${state === 'won' ? 'ring-2 ring-offset-4 ring-offset-beige' : ''}`}>
                          <Artwork conceptSlug={c.slug} room={room} seedOffset={match} alt="" className="aspect-[3/4] sm:aspect-[4/5] lg:aspect-square" />
                          <span className="absolute inset-x-0 bottom-0 flex gap-0.5 p-2 sm:p-3" aria-hidden>
                            {c.palette.map((p) => (
                              <span key={p.hex} className="h-2 flex-1 sm:h-3" style={{ background: p.hex }} />
                            ))}
                          </span>
                          <AnimatePresence>
                            {state === 'won' && (
                              <motion.span
                                className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full bg-espresso text-ivory"
                                initial={reduce ? { opacity: 0 } : { scale: 0, rotate: -40 }}
                                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                                transition={{ type: 'spring', stiffness: 520, damping: 18 }}
                                aria-hidden
                              >
                                <Check className="h-5 w-5" strokeWidth={2} />
                              </motion.span>
                            )}
                          </AnimatePresence>
                        </span>
                        <span className="mt-3 block font-display text-xl leading-tight sm:text-3xl">{c.name}</span>
                        <span className="mt-1 block text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-ink-soft">
                          {c.style}
                          <span className="hidden sm:inline"> · {roomLabel[room]}</span>
                        </span>
                      </motion.button>
                    )
                  })}
                  <span className="pointer-events-none absolute left-1/2 top-[38%] z-20 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-line bg-ivory font-display text-lg italic sm:top-[42%] sm:h-14 sm:w-14 sm:text-xl" aria-hidden>
                    or
                  </span>
                </motion.div>
              ) : (
                champion && (
                  <motion.div key="result" initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} className="mt-5 grid gap-6 sm:grid-cols-2 sm:items-end">
                    <Link to={`/designs/${champion.slug}`} className="group block" data-cursor="View">
                      <Artwork conceptSlug={champion.slug} room={champion.rooms[1]} alt={`${champion.name}: your match`} className="aspect-[4/5]" />
                    </Link>
                    <div>
                      <p className="flex items-center gap-2 text-[0.75rem] font-semibold uppercase tracking-[0.2em] text-taupe-ink">
                        <Sparkles className="h-4 w-4" aria-hidden /> Your match
                      </p>
                      <h3 className="mt-3 text-display-sm">{champion.name}</h3>
                      <p className="mt-2 font-display text-xl italic text-espresso/80">{champion.tagline}</p>
                      <div className="mt-6 flex flex-wrap gap-2">
                        <Link to={`/designs/${champion.slug}`} className="inline-flex items-center gap-2 bg-espresso px-5 py-3 text-[0.75rem] font-semibold uppercase tracking-[0.18em] text-ivory hover:bg-bronze">
                          See this design
                        </Link>
                        <button type="button" onClick={() => openTasteDrawer('share')} className="inline-flex items-center gap-2 border border-espresso px-5 py-3 text-[0.75rem] font-semibold uppercase tracking-[0.18em] hover:bg-espresso hover:text-ivory">
                          <Share2 className="h-4 w-4" aria-hidden /> Share my style
                        </button>
                      </div>
                      <button type="button" onClick={() => setWinners([])} className="mt-5 inline-flex items-center gap-2 text-sm text-ink-soft underline-offset-4 hover:underline">
                        <RotateCcw className="h-4 w-4" aria-hidden /> Play again
                      </button>
                    </div>
                  </motion.div>
                )
              )}
            </AnimatePresence>
            {!done && <p className="mt-5 hidden text-xs text-ink-soft sm:block">Tip: use ← and → on your keyboard.</p>}
          </div>

          <aside className="lg:col-span-4 lg:pt-10" aria-label="Your style so far">
            <div className="border border-line bg-ivory p-6 sm:p-8">
              <TasteMeter mix={mix} />
              <button type="button" onClick={() => openTasteDrawer()} className="link-underline mt-6 text-sm">
                Open my picks
              </button>
            </div>
          </aside>
        </div>
      </div>
    </section>
  )
}
