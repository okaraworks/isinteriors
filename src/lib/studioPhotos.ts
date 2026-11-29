import { useMemo } from 'react'
import { useContent } from '../content/store'
import type { ProjectContent } from '../content/types'
import { studioVideos } from '../data/videos'
import { mediaImage } from './media'

export interface StudioPhoto {
  src: string
  srcSet?: string
  alt: string
  title: string
  caption: string
  /** Where it came from, so a card can link to the project or the reel. */
  kind: 'project' | 'reel'
  slug: string
}

/** Poster frames from the studio's reels that are large enough to use as photos. */
export const reelPhotos: StudioPhoto[] = ['bedroom', 'kitchen', 'renovation-before-after', 'living-dining', 'media-wall'].flatMap((slug) => {
  const v = studioVideos.find((x) => x.slug === slug)
  return v ? [{ src: `/videos/${slug}.webp`, alt: v.caption, title: v.title, caption: 'From the studio reels', kind: 'reel' as const, slug }] : []
})

export function projectPhotos(projects: ProjectContent[]): StudioPhoto[] {
  return projects
    .filter((p) => !p.sample)
    .flatMap((p) => [p.cover, ...(p.gallery ?? [])].filter((m) => m && m.type === 'image').map((m) => ({ m: m!, p })))
    .map(({ m, p }) => {
      const img = mediaImage(m)
      return { src: img.src ?? m.url, srcSet: img.srcSet, alt: m.alt || p.title, title: p.title, caption: p.category, kind: 'project' as const, slug: p.slug }
    })
}

/**
 * The studio's real photography (projects edited in /studio/content, plus reel
 * frames), interleaved so neighbouring images come from different rooms.
 * `large` drops the two small reel frames for full-screen use.
 */
export function useStudioPhotos({ large = false }: { large?: boolean } = {}): StudioPhoto[] {
  const { projects } = useContent()
  return useMemo(() => {
    const photos = projectPhotos(projects)
    const reels = large ? reelPhotos.slice(0, 3) : reelPhotos
    const out: StudioPhoto[] = []
    for (let i = 0; i < Math.max(photos.length, reels.length); i++) {
      if (photos[i]) out.push(photos[i])
      if (reels[i]) out.push(reels[i])
    }
    return out
  }, [projects, large])
}
