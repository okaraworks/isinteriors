import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useStudioPhotos } from '../../lib/studioPhotos'
import { ButtonLink } from '../ui/Button'
import { RevealLines } from '../ui/Reveal'

const SLIDE_MS = 6500

/**
 * Full-screen hero: the studio's real photography crossfades behind the
 * headline with a slow drift-and-zoom. Pauses on hover/focus, when the tab is
 * hidden or the hero is scrolled away; with reduced motion it stays still and
 * only changes when the visitor uses the controls.
 */
export function Hero() {
  const slides = useStudioPhotos({ large: true })
  const reduce = useReducedMotion()
  const [i, setI] = useState(0)
  const [userPaused, setUserPaused] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [visible, setVisible] = useState(true)
  const ref = useRef<HTMLElement>(null)
  const n = slides.length
  const playing = !reduce && !userPaused && !hovered && visible && n > 1
  const s = slides[i % Math.max(n, 1)]

  const go = useCallback((d: number) => setI((v) => (v + d + n) % n), [n])

  useEffect(() => {
    if (!playing) return
    const t = window.setTimeout(() => go(1), SLIDE_MS)
    return () => window.clearTimeout(t)
  }, [playing, i, go])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting && document.visibilityState === 'visible'), { threshold: 0.2 })
    io.observe(el)
    const onVis = () => setVisible(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', onVis)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  // Warm the next image so each crossfade lands on a loaded photo.
  useEffect(() => {
    const next = slides[(i + 1) % Math.max(n, 1)]
    if (!next) return
    const load = () => {
      const img = new Image()
      img.sizes = window.innerWidth >= 1024 ? '56vw' : '100vw'
      if (next.srcSet) img.srcset = next.srcSet
      img.src = next.src
    }
    // The first slide gets the connection to itself; fetch the next one once the page has settled.
    if (i > 0) return load()
    let t = 0
    const later = () => (t = window.setTimeout(load, 1500))
    if (document.readyState === 'complete') later()
    else window.addEventListener('load', later, { once: true })
    return () => {
      window.removeEventListener('load', later)
      window.clearTimeout(t)
    }
  }, [i, n, slides])

  const drift = i % 2 === 0 ? ['-1.5%', '1.5%'] : ['1.5%', '-1.5%']

  return (
    <section
      ref={ref}
      aria-labelledby="hero-title"
      aria-roledescription="carousel"
      className="relative isolate flex min-h-[100svh] flex-col justify-end overflow-hidden bg-espresso text-ivory"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
    >
      {/* Background slides */}
      <div className="absolute inset-0 -z-10" aria-hidden>
        {/* Phones: the photo fills the screen. Laptops and desktops: it sits as a tall
            panel on the right, so the portrait photos stay sharp and the text has room. */}
        <div className="absolute inset-0 overflow-hidden lg:left-[44%]">
        <AnimatePresence initial={false}>
          {s && (
            <motion.div
              key={s.src}
              className="absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduce ? 0 : 1.6, ease: 'easeInOut' }}
            >
              <motion.img
                src={s.src}
                srcSet={s.srcSet}
                sizes="(min-width: 1024px) 56vw, 100vw"
                alt=""
                fetchPriority={i === 0 ? 'high' : 'auto'}
                decoding="async"
                className="h-full w-full object-cover"
                initial={reduce ? false : { scale: 1.04, x: drift[0] }}
                animate={reduce ? undefined : { scale: 1.14, x: drift[1] }}
                transition={{ duration: SLIDE_MS / 1000 + 2, ease: 'linear' }}
              />
            </motion.div>
          )}
        </AnimatePresence>
        {/* Large screens: melt the photo's left edge into the espresso panel. */}
        <div className="absolute inset-y-0 left-0 hidden w-[45%] bg-[linear-gradient(90deg,rgb(69_56_47)_0%,rgb(69_56_47/0.7)_30%,transparent_100%)] lg:block" />
        </div>
        {/* Legibility: a warm espresso wash, deeper at the top (header) and bottom (text). */}
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(38_30_24/0.62)_0%,rgb(38_30_24/0.12)_28%,rgb(38_30_24/0.2)_50%,rgb(38_30_24/0.88)_100%)]" />
      </div>

      <div className="container-editorial pb-24 pt-32 lg:pb-10">
        <div className="grid items-end gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <motion.p
              className="eyebrow flex items-center gap-4 !text-beige"
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1, delay: 0.1 }}
            >
              <span className="h-px w-10 bg-current" aria-hidden />
              Interior architecture &amp; design studio
            </motion.p>
            <h1 id="hero-title" className="mt-6 text-[clamp(3rem,8.4vw,8.5rem)] lg:text-[clamp(3.5rem,5.3vw,7rem)] leading-[0.9] [text-shadow:0_2px_30px_rgb(38_30_24/0.35)]">
              <RevealLines lines={['Spaces composed']} delay={0.15} />
              <RevealLines lines={['with quiet intent.']} delay={0.3} className="italic text-beige" />
            </h1>
            <motion.div
              className="mt-8 grid max-w-xl gap-7"
              // Visible from the first frame (it is the page's largest text); it only settles into place.
              initial={reduce ? false : { y: 14 }}
              animate={{ y: 0 }}
              transition={{ duration: 1.1, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
            >
              <p className="text-[1.05rem] leading-relaxed text-ivory/90">
                ISOE Interiors designs calm, crafted homes, workplaces and hospitality spaces, from the first site visit to the final styled room.
              </p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <ButtonLink to="/book-a-site-visit" className="!bg-ivory !text-espresso hover:!bg-beige">
                  Book a Site Visit
                </ButtonLink>
                <ButtonLink to="/designs" variant="light" className="glass-dark">
                  Explore Our Designs
                </ButtonLink>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Caption + controls */}
        {n > 0 && (
          <div className="glass-dark mt-12 flex flex-col gap-5 rounded-2xl px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:mr-16">
            <div aria-live={playing ? 'off' : 'polite'} className="min-h-10 text-sm">
              <AnimatePresence mode="wait" initial={false}>
                <motion.p key={s.src} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.4 }}>
                  <span className="font-display text-xl text-ivory">{s.title}</span>
                  <span className="ml-3 text-[0.75rem] font-semibold uppercase tracking-[0.18em] text-beige/90">{s.caption}</span>
                  <span className="sr-only">. {s.alt}</span>
                </motion.p>
              </AnimatePresence>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex flex-1 gap-1.5 sm:w-48 sm:flex-none" aria-hidden>
                {slides.map((x, k) => (
                  <span key={x.src} className="relative h-[2px] flex-1 overflow-hidden bg-ivory/25">
                    {k < i && <span className="absolute inset-0 bg-ivory" />}
                    {k === i && (
                      <motion.span
                        key={`${i}-${playing}`}
                        className="absolute inset-0 origin-left bg-ivory"
                        initial={{ scaleX: playing ? 0 : 1 }}
                        animate={{ scaleX: 1 }}
                        transition={{ duration: playing ? SLIDE_MS / 1000 : 0, ease: 'linear' }}
                      />
                    )}
                  </span>
                ))}
              </div>
              <span className="text-[0.75rem] font-semibold tabular-nums tracking-[0.18em] text-ivory/85">
                {String(i + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}
              </span>
              <div className="flex">
                <HeroButton label="Previous photo" onClick={() => go(-1)}>
                  <ChevronLeft className="h-5 w-5" strokeWidth={1.5} />
                </HeroButton>
                {!reduce && (
                  <HeroButton label={userPaused ? 'Play slideshow' : 'Pause slideshow'} onClick={() => setUserPaused((v) => !v)}>
                    {userPaused ? <Play className="h-4 w-4" strokeWidth={1.5} /> : <Pause className="h-4 w-4" strokeWidth={1.5} />}
                  </HeroButton>
                )}
                <HeroButton label="Next photo" onClick={() => go(1)}>
                  <ChevronRight className="h-5 w-5" strokeWidth={1.5} />
                </HeroButton>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

function HeroButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex h-11 w-11 items-center justify-center rounded-full text-ivory transition-colors hover:bg-ivory/15 focus-visible:outline-ivory"
    >
      {children}
    </button>
  )
}
