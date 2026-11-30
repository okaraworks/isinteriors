import { builtInConcepts, type DesignConcept } from '../data/concepts'
import { getContent, useContent } from './store'

/**
 * The live design collections: built-in ones until the studio saves its own
 * list in /studio/content. Hidden designs are left out everywhere on the site.
 */
const visible = (list: DesignConcept[]) => {
  const shown = list.filter((d) => !d.hidden)
  return shown.length ? shown : builtInConcepts
}

let lastAll: DesignConcept[] | null = null
let lastShown: DesignConcept[] = builtInConcepts
const memo = (all: DesignConcept[]) => {
  if (all !== lastAll) {
    lastAll = all
    lastShown = visible(all)
  }
  return lastShown
}

/** Designs shown on the site, in order. Re-renders when the studio's edits load. */
export const useDesigns = () => memo(useContent().designs)

/** Same list outside React (tools, stats). */
export const getDesigns = () => memo(getContent().designs)

/** A design shown on the site, by slug. */
export const findDesign = (list: DesignConcept[], slug: string | null | undefined) => (slug ? list.find((c) => c.slug === slug) : undefined)

/** For names and artwork of older references (bookings, projects): also finds hidden and removed built-in designs. */
export function anyDesign(slug: string | null | undefined): DesignConcept | undefined {
  if (!slug) return undefined
  return getContent().designs.find((c) => c.slug === slug) ?? builtInConcepts.find((c) => c.slug === slug)
}

/** Hook version of anyDesign. */
export function useAnyDesign(slug: string | null | undefined) {
  const all = useContent().designs
  if (!slug) return undefined
  return all.find((c) => c.slug === slug) ?? builtInConcepts.find((c) => c.slug === slug)
}
