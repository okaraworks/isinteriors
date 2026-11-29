import { useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { studioVideos, type StudioVideo } from '../../data/videos'
import { Reveal } from '../ui/Reveal'
import { SectionHeading } from '../ui/SectionHeading'

/**
 * One clip. Nothing downloads until the clip scrolls into view (preload="none");
 * it then plays muted on loop, and pauses when it leaves. With reduced motion it
 * shows the poster and plays only when tapped.
 */
function Reel({ v }: { v: StudioVideo }) {
  const ref = useRef<HTMLVideoElement>(null)
  const reduce = useReducedMotion()
  const [playing, setPlaying] = useState(false)
  // Posters are fetched only as the strip nears the screen, saving mobile data on first load.
  const [near, setNear] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el || near) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: '800px 800px' })
    io.observe(el)
    return () => io.disconnect()
  }, [near])

  useEffect(() => {
    const el = ref.current
    if (!el || reduce) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) void el.play().catch(() => {})
        else el.pause()
      },
      { threshold: 0.6 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [reduce])

  const toggle = () => {
    const el = ref.current
    if (!el) return
    if (el.paused) void el.play().catch(() => {})
    else el.pause()
  }

  return (
    <figure className="w-[min(72vw,17rem)] shrink-0 snap-start">
      <button type="button" onClick={toggle} className="group relative block aspect-[9/16] w-full overflow-hidden bg-beige" aria-label={`${playing ? 'Pause' : 'Play'} video: ${v.title}`} data-cursor={playing ? 'Pause' : 'Play'}>
        <video
          ref={ref}
          className="absolute inset-0 h-full w-full object-cover"
          src={`/videos/${v.slug}.mp4`}
          poster={near ? `/videos/${v.slug}.webp` : undefined}
          muted
          loop
          playsInline
          preload="none"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          aria-hidden
        />
        <span className={`absolute bottom-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-ivory/85 text-espresso transition-opacity ${playing ? 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100' : 'opacity-100'}`} aria-hidden>
          {playing ? (
            <svg width="12" height="12" viewBox="0 0 12 12"><path d="M2 1h3v10H2zM7 1h3v10H7z" fill="currentColor" /></svg>
          ) : (
            <svg width="12" height="12" viewBox="0 0 12 12"><path d="M2 1l9 5-9 5z" fill="currentColor" /></svg>
          )}
        </span>
      </button>
      <figcaption className="mt-4">
        <span className="block font-display text-2xl leading-tight">{v.title}</span>
        <span className="mt-1 block text-sm text-ink-soft">{v.caption}</span>
      </figcaption>
    </figure>
  )
}

export function StudioReels({ index }: { index?: string }) {
  return (
    <section id="reels" aria-labelledby="reels-title" className="py-20 sm:py-32">
      <div className="container-editorial">
        <SectionHeading
          index={index}
          eyebrow="On film"
          id="reels-title"
          title={
            <>
              Recent work, <em className="text-taupe">in motion</em>
            </>
          }
          intro={<p>Short walk-throughs of finished rooms by the studio.</p>}
        />
        <Reveal>
          <div className="-mx-[var(--gutter,1rem)] mt-10 sm:mt-14 flex snap-x scroll-px-4 gap-5 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0" role="list" aria-label="Studio videos">
            {studioVideos.map((v) => (
              <div role="listitem" key={v.slug}>
                <Reel v={v} />
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  )
}
