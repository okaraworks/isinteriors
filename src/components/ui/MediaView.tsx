import { useReducedMotion } from 'framer-motion'
import type { Media } from '../../content/types'
import { mediaImage, mediaVideo } from '../../lib/media'

/** A studio photo or video filling its (positioned) parent. Videos are muted loops; static under reduced motion. */
export function MediaView({ media, alt, priority, sizes = '(min-width: 1024px) 50vw, 100vw', className = '', controls = false }: { media: Media; alt: string; priority?: boolean; sizes?: string; className?: string; controls?: boolean }) {
  const reduce = useReducedMotion()
  const img = mediaImage(media)
  const cls = `absolute inset-0 h-full w-full object-cover ${className}`
  if (media.type === 'video') {
    return (
      <video
        className={cls}
        src={mediaVideo(media)}
        poster={img.src}
        muted
        loop
        playsInline
        autoPlay={!reduce && !controls}
        controls={controls}
        preload={priority ? 'auto' : 'metadata'}
        aria-label={media.alt || alt}
      />
    )
  }
  return <img src={img.src} srcSet={img.srcSet} sizes={sizes} alt={media.alt || alt} loading={priority ? 'eager' : 'lazy'} decoding="async" className={cls} />
}
