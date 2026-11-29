import { useReducedMotion } from 'framer-motion'
import { Link } from 'react-router'
import { useStudioPhotos } from '../../lib/studioPhotos'
import { useNearViewport } from '../../lib/useNearViewport'

/**
 * A slow, continuous ribbon of the studio's real rooms between sections.
 * Pauses on hover or focus; with reduced motion it becomes a normal
 * swipeable row. Images are lazy so it costs nothing until it's near.
 */
export function PhotoMarquee() {
  const photos = useStudioPhotos()
  const reduce = useReducedMotion()
  const [box, near] = useNearViewport<HTMLElement>('300px')
  if (photos.length < 3) return null
  const loop = reduce ? photos : [...photos, ...photos]

  return (
    <section ref={box} aria-label="Recent rooms by the studio" className="overflow-hidden py-4 sm:py-6">
      <div className={reduce ? 'no-scrollbar overflow-x-auto' : ''}>
        <ul className={`flex w-max gap-3 sm:gap-4 ${reduce ? 'px-4' : 'marquee'}`}>
          {loop.map((p, i) => (
            <li key={`${p.src}-${i}`} aria-hidden={i >= photos.length || undefined} className="w-[42vw] max-w-[15rem] shrink-0 sm:w-[18rem] sm:max-w-none">
              <Link
                to={p.kind === 'reel' ? '/#reels' : `/projects#${p.slug}`}
                tabIndex={i >= photos.length ? -1 : undefined}
                className="group relative block aspect-[4/5] overflow-hidden bg-beige"
                data-cursor="View"
              >
                {near && <img
                  src={p.src}
                  srcSet={p.srcSet}
                  sizes="(min-width: 640px) 18rem, 42vw"
                  alt={i >= photos.length ? '' : p.alt}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-[1600ms] ease-[var(--ease-editorial)] group-hover:scale-[1.05]"
                />}
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-espresso/75 to-transparent px-3 pb-3 pt-10 text-[0.75rem] font-semibold uppercase tracking-[0.16em] text-ivory">
                  {p.title}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
