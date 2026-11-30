import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Download, Heart, Loader2, Share2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { conceptBySlug } from '../../data/concepts'
import { hasTaste, resetTaste, tasteMix, togglePick, toggleSave, useTaste } from '../../lib/taste'
import { Artwork } from '../ui/Artwork'
import { onOpenTasteDrawer, type DrawerView } from './drawerBus'
import { drawStyleCard, shareStyleCard } from './styleCard'
import { CountUp, TasteMeter } from './TasteMeter'

/**
 * A small floating "your style" pill that appears once the visitor has shown
 * some taste, and the drawer it opens: their style meter, saved designs, loved
 * colours and materials, a shareable style card and a booking link that
 * carries it all to the studio.
 */
export function TasteDrawer() {
  const { pathname } = useLocation()
  const reduce = useReducedMotion()
  const taste = useTaste()
  const mix = useMemo(() => tasteMix(taste), [taste])
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<DrawerView>('picks')
  const [card, setCard] = useState<{ file: File; url: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const show = (v: DrawerView = 'picks') => {
    setView(v)
    setOpen(true)
  }
  useEffect(() => onOpenTasteDrawer(show), [])
  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  // Make the card when the share view opens, and again whenever the taste changes.
  useEffect(() => {
    if (!open || view !== 'share' || !hasTaste(taste)) return
    let gone = false
    void drawStyleCard(taste).then((file) => {
      if (gone || !file) return
      setCard((old) => {
        if (old) URL.revokeObjectURL(old.url)
        return { file, url: URL.createObjectURL(file) }
      })
    })
    return () => {
      gone = true
    }
  }, [open, view, taste])

  // Pulse the pill when the top style changes, so visitors notice their meter moved.
  const topKey = mix[0] ? `${mix[0].concept.slug}:${mix[0].pct}` : ''
  const [pulse, setPulse] = useState(0)
  const [lastTop, setLastTop] = useState(topKey)
  if (topKey !== lastTop) {
    setLastTop(topKey)
    if (lastTop) setPulse((p) => p + 1)
  }

  // Step aside while "This or that" is on screen: it has its own meter.
  const [gameInView, setGameInView] = useState(false)
  useEffect(() => {
    const el = document.getElementById('this-or-that')
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setGameInView(e.isIntersecting), { threshold: 0.15 })
    io.observe(el)
    return () => {
      io.disconnect()
      setGameInView(false)
    }
  }, [pathname])

  const hidden = gameInView || pathname.startsWith('/studio') || pathname.startsWith('/book-a-site-visit') || pathname.startsWith('/company-profile')
  const top = mix[0]
  const saved = taste.saved.map(conceptBySlug).filter((c) => !!c)

  const share = async () => {
    if (!card || !top) return
    setBusy(true)
    setMsg(null)
    const r = await shareStyleCard(card.file, top.concept.slug, top.concept.style)
    setBusy(false)
    if (r === 'downloaded') setMsg('Saved to your downloads. Share it anywhere.')
  }

  return (
    <>
      <AnimatePresence>
        {!hidden && top && !open && (
          <motion.button
            type="button"
            onClick={() => show()}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: reduce ? 0 : 20 }}
            transition={{ type: 'spring', stiffness: 400, damping: 28 }}
            className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] left-3 z-30 flex items-center gap-2.5 rounded-full border border-line bg-ivory/95 py-1.5 pl-1.5 pr-4 text-left shadow-[0_12px_30px_-14px_rgb(69_56_47/0.45)] backdrop-blur-md print:hidden lg:bottom-6 lg:left-auto lg:right-28"
            aria-label={`Your style: ${top.pct}% ${top.concept.style}. Open your picks`}
            data-cursor="Picks"
          >
            <motion.span
              key={pulse}
              className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full"
              style={{ background: `conic-gradient(${top.concept.scene.accent} ${top.pct * 3.6}deg, rgb(69 56 47 / 0.12) 0)` }}
              initial={reduce || !pulse ? false : { scale: 1.25 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 300, damping: 12 }}
              aria-hidden
            >
              <span className="grid h-8 w-8 place-items-center whitespace-nowrap rounded-full bg-ivory text-[0.65rem] font-semibold tracking-tight">
                <span>
                  <CountUp value={top.pct} />%
                </span>
              </span>
            </motion.span>
            <span className="leading-tight" aria-hidden>
              <span className="hidden text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-ink-soft sm:block">Your style</span>
              <span className="block max-w-[8.5rem] truncate font-display text-base sm:max-w-[11rem] sm:text-lg">{top.concept.style}</span>
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      <dialog
        ref={dialog}
        aria-labelledby="picks-title"
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === dialog.current && setOpen(false)}
        className="taste-drawer m-0 ml-auto h-[100dvh] max-h-none w-full max-w-md bg-ivory p-0 text-espresso backdrop:bg-espresso/40 backdrop:backdrop-blur-[2px] max-sm:mt-auto max-sm:h-[88dvh] max-sm:max-w-none"
      >
        {open && (
          <motion.div
            className="flex h-full flex-col"
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: reduce ? 0.1 : 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-center justify-between border-b border-line px-6 py-4">
              <div role="tablist" aria-label="Your picks" className="flex gap-5">
                {(['picks', 'share'] as const).map((v) => (
                  <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)} className={`border-b-2 pb-1 text-[0.75rem] font-semibold uppercase tracking-[0.18em] ${view === v ? 'border-espresso' : 'border-transparent text-ink-soft'}`}>
                    {v === 'picks' ? 'Your picks' : 'Style card'}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => setOpen(false)} className="grid h-10 w-10 place-items-center rounded-full hover:bg-beige" aria-label="Close" autoFocus>
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <h2 id="picks-title" className="sr-only">
              Your picks and style
            </h2>

            <div className="flex-1 overflow-y-auto px-6 py-6" data-lenis-prevent="">
              {!hasTaste(taste) ? (
                <div className="space-y-4 text-sm text-ink-soft">
                  <p>Nothing here yet. Tap ♥ on designs, colours and materials you like, or play “This or that”, and your style builds up here.</p>
                  <Link to="/#this-or-that" onClick={() => setOpen(false)} className="link-underline text-espresso">
                    Play “This or that”
                  </Link>
                </div>
              ) : view === 'picks' ? (
                <div className="space-y-9">
                  <TasteMeter mix={mix} />

                  {saved.length > 0 && (
                    <section aria-labelledby="pk-saved">
                      <h3 id="pk-saved" className="eyebrow">
                        Saved designs
                      </h3>
                      <ul className="mt-4 grid grid-cols-3 gap-3">
                        <AnimatePresence initial={false}>
                          {saved.map((c) => (
                            <motion.li key={c.slug} layout={!reduce} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} className="relative">
                              <Link to={`/designs/${c.slug}`} onClick={() => setOpen(false)} className="block">
                                <Artwork conceptSlug={c.slug} alt={c.name} className="aspect-square" />
                                <span className="mt-1.5 block truncate text-xs">{c.name}</span>
                              </Link>
                              <button type="button" onClick={() => toggleSave(c.slug)} className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-ivory/90" aria-label={`Remove ${c.name}`}>
                                <X className="h-3.5 w-3.5" aria-hidden />
                              </button>
                            </motion.li>
                          ))}
                        </AnimatePresence>
                      </ul>
                    </section>
                  )}

                  <section aria-labelledby="pk-loved">
                    <h3 id="pk-loved" className="eyebrow">
                      Loved colours &amp; materials
                    </h3>
                    {taste.picks.length ? (
                      <ul className="mt-4 flex flex-wrap gap-2">
                        <AnimatePresence initial={false}>
                          {taste.picks.map((p) => (
                            <motion.li key={`${p.kind}-${p.name}`} layout={!reduce} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}>
                              <button type="button" onClick={() => togglePick(p)} className="group inline-flex items-center gap-2 rounded-full border border-line bg-white py-1 pl-1 pr-3 text-xs hover:border-espresso" aria-label={`Remove ${p.name}`}>
                                <span className={`h-6 w-6 border border-line ${p.kind === 'colour' ? 'rounded-full' : 'rounded-[0.35rem]'}`} style={{ background: p.hex }} aria-hidden />
                                {p.name}
                                <X className="h-3 w-3 opacity-50 group-hover:opacity-100" aria-hidden />
                              </button>
                            </motion.li>
                          ))}
                        </AnimatePresence>
                      </ul>
                    ) : (
                      <p className="mt-3 text-sm text-ink-soft">
                        On any design page, tap <Heart className="inline h-3.5 w-3.5" aria-label="the heart" /> on a colour or material to keep it here.
                      </p>
                    )}
                  </section>
                </div>
              ) : (
                <div className="space-y-5">
                  <p className="text-sm text-ink-soft">Your style as a picture. Share it with your partner, or post it to your status.</p>
                  <div className="overflow-hidden border border-line bg-beige shadow-[0_20px_40px_-24px_rgb(69_56_47/0.5)]">
                    {card ? <img src={card.url} alt={top ? `Style card: ${top.pct}% ${top.concept.style}` : 'Style card'} className="block w-full" /> : <div className="grid aspect-[4/5] place-items-center text-sm text-ink-soft">Making your card…</div>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={share} disabled={!card || busy} className="inline-flex items-center gap-2 bg-espresso px-5 py-3 text-[0.75rem] font-semibold uppercase tracking-[0.18em] text-ivory disabled:opacity-60">
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Share2 className="h-4 w-4" aria-hidden />}
                      Share
                    </button>
                    {card && (
                      <a href={card.url} download={card.file.name} className="inline-flex items-center gap-2 border border-espresso px-5 py-3 text-[0.75rem] font-semibold uppercase tracking-[0.18em]">
                        <Download className="h-4 w-4" aria-hidden /> Save image
                      </a>
                    )}
                  </div>
                  <p role="status" className="min-h-5 text-xs text-ink-soft">
                    {msg}
                  </p>
                </div>
              )}
            </div>

            {hasTaste(taste) && (
              <div className="space-y-3 border-t border-line px-6 py-5" style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}>
                <Link
                  to={`/book-a-site-visit?type=consultation${top ? `&design=${top.concept.slug}` : ''}`}
                  onClick={() => setOpen(false)}
                  className="flex h-12 items-center justify-center bg-espresso text-[0.75rem] font-semibold uppercase tracking-[0.18em] text-ivory hover:bg-bronze"
                >
                  Book with my picks
                </Link>
                <p className="flex items-center justify-between text-xs text-ink-soft">
                  <span>Your picks go with your request. They stay on this device.</span>
                  <button type="button" onClick={resetTaste} className="link-underline shrink-0 pl-3">
                    Start over
                  </button>
                </p>
              </div>
            )}
          </motion.div>
        )}
      </dialog>
    </>
  )
}
