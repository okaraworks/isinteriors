import { useSyncExternalStore } from 'react'
import { firebaseEnabled, getDb } from '../lib/firebase'
import { defaultContent } from './defaults'
import { sanitizeDesigns } from './designShape'
import type { BudgetContent, Content, ContentDoc, MarketingContent, ProjectContent, SiteContent } from './types'
import type { Testimonial } from '../data/testimonials'

/**
 * Site content that the studio can edit in /studio/content.
 *
 * Values start from the source files (src/config/site.ts, src/data/*) so the
 * site always renders, then the studio's saved edits are loaded from the
 * public-read, admin-write Firestore collection `content`. The last loaded
 * copy is cached in localStorage so repeat visits show it immediately.
 */
const CACHE_KEY = 'isoe:content:v1'
const listeners = new Set<() => void>()
// Set from the cache below, once the helpers it uses are defined.
let current: Content = defaultContent
let loadPromise: Promise<void> | null = null
/** True once the studio's saved content has been fetched (or there is nothing to fetch). */
let ready = !firebaseEnabled

const isStr = (v: unknown): v is string => typeof v === 'string'
const nonEmpty = (v: unknown): string | null => (isStr(v) && v.trim() ? v.trim() : null)

/** Studio value wins when it is set; otherwise the file/env value is kept. */
export function mergeContent(base: Content, docs: Partial<Record<ContentDoc, Record<string, unknown>>>): Content {
  const s = docs.site ?? {}
  const loc = s.location as { lat?: unknown; lng?: unknown } | null | undefined
  const validLoc = loc && typeof loc.lat === 'number' && typeof loc.lng === 'number' && Math.abs(loc.lat) <= 90 && Math.abs(loc.lng) <= 180 ? { lat: loc.lat, lng: loc.lng } : null
  const cur = s.currency as { code?: unknown; locale?: unknown } | undefined
  const site: SiteContent = {
    phone: nonEmpty(s.phone) ?? base.site.phone,
    email: nonEmpty(s.email) ?? base.site.email,
    whatsapp: nonEmpty(s.whatsapp) ?? base.site.whatsapp,
    address: Array.isArray(s.address) && s.address.some((l) => nonEmpty(l)) ? (s.address as unknown[]).map(nonEmpty).filter((l): l is string => !!l) : base.site.address,
    hours: nonEmpty(s.hours) ?? base.site.hours,
    instagram: nonEmpty(s.instagram)?.replace(/^@/, '') ?? base.site.instagram,
    pinterest: nonEmpty(s.pinterest) ?? base.site.pinterest,
    linkedin: nonEmpty(s.linkedin) ?? base.site.linkedin,
    location: validLoc ?? base.site.location,
    serviceAreas: Array.isArray(s.serviceAreas)
      ? (s.serviceAreas as Record<string, unknown>[])
          .filter((a) => a && nonEmpty(a.name) && typeof a.lat === 'number' && typeof a.lng === 'number' && typeof a.radiusKm === 'number' && Math.abs(a.lat) <= 90 && Math.abs(a.lng) <= 180 && a.radiusKm > 0)
          .map((a) => ({ name: (a.name as string).trim(), lat: a.lat as number, lng: a.lng as number, radiusKm: a.radiusKm as number }))
      : base.site.serviceAreas,
    currency: cur && nonEmpty(cur.code) && nonEmpty(cur.locale) ? { code: (cur.code as string).toUpperCase(), locale: cur.locale as string } : base.site.currency,
    currencyConfirmed: s.currencyConfirmed === true || base.site.currencyConfirmed,
  }

  const p = docs.projects
  const projects = p && Array.isArray(p.items) ? (p.items as ProjectContent[]).filter((x) => x && isStr(x.slug) && isStr(x.title)) : base.projects

  const dz = docs.designs
  const designs = dz && Array.isArray(dz.items) ? sanitizeDesigns(dz.items) : base.designs

  const t = docs.testimonials
  const testimonials = t && Array.isArray(t.items) ? (t.items as Testimonial[]).filter((x) => x && nonEmpty(x.quote) && nonEmpty(x.name)) : base.testimonials

  const b = docs.budget as Partial<BudgetContent> | undefined
  const rows = <T extends { id: string }>(saved: unknown, fallback: T[]): T[] =>
    Array.isArray(saved) ? fallback.map((f) => ({ ...f, ...((saved as T[]).find((r) => r && r.id === f.id) ?? {}) })) : fallback
  const budget: BudgetContent = b
    ? {
        projectTypes: rows(b.projectTypes, base.budget.projectTypes),
        scopes: rows(b.scopes, base.budget.scopes),
        finishes: rows(b.finishes, base.budget.finishes),
        designFeeShare: b.designFeeShare && typeof b.designFeeShare.low === 'number' && typeof b.designFeeShare.high === 'number' ? b.designFeeShare : base.budget.designFeeShare,
        rangeSpread: typeof b.rangeSpread === 'number' ? b.rangeSpread : base.budget.rangeSpread,
        ratesConfirmed: b.ratesConfirmed === true,
      }
    : base.budget

  const m = docs.marketing as Partial<MarketingContent> | undefined
  const a = m?.announcement
  const href = a && isStr(a.href) && (/^\/(?!\/)/.test(a.href) || /^https:\/\//.test(a.href)) ? a.href : ''
  const marketing: MarketingContent = m
    ? {
        announcement: { active: a?.active === true && !!nonEmpty(a?.text), text: nonEmpty(a?.text) ?? '', linkLabel: nonEmpty(a?.linkLabel) ?? '', href },
        homeTitle: nonEmpty(m.homeTitle),
        homeDescription: nonEmpty(m.homeDescription),
        profileIntro: nonEmpty(m.profileIntro),
        profileHighlights: Array.isArray(m.profileHighlights) ? m.profileHighlights.map(nonEmpty).filter((x): x is string => !!x) : [],
      }
    : base.marketing

  const fromStudio = Object.keys(docs).length > 0
  return { site, projects, designs, testimonials, budget, marketing, source: fromStudio ? 'studio' : base.source }
}

function readCache(): Content | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    return mergeContent(defaultContent, JSON.parse(raw) as Partial<Record<ContentDoc, Record<string, unknown>>>)
  } catch {
    return null
  }
}

current = readCache() ?? defaultContent

function set(next: Content) {
  current = next
  listeners.forEach((l) => l())
}

/** Loads the studio's saved content once per page load (one read per saved document). */
export function loadContent(force = false): Promise<void> {
  if (!firebaseEnabled) return Promise.resolve()
  if (loadPromise && !force) return loadPromise
  loadPromise = (async () => {
    try {
      const db = await getDb()
      const { collection, getDocs } = await import('firebase/firestore')
      const snap = await getDocs(collection(db, 'content'))
      const docs: Partial<Record<ContentDoc, Record<string, unknown>>> = {}
      snap.forEach((d) => {
        if (['site', 'projects', 'designs', 'testimonials', 'budget', 'marketing'].includes(d.id)) {
          const { updatedAt: _u, updatedBy: _b, ...data } = d.data()
          docs[d.id as ContentDoc] = data
        }
      })
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(docs))
      } catch {
        /* storage unavailable */
      }
      set(mergeContent(defaultContent, docs))
    } catch (e) {
      if (import.meta.env.DEV) console.warn('[content] using built-in content', e)
    } finally {
      if (!ready) {
        ready = true
        listeners.forEach((l) => l())
      }
    }
  })()
  return loadPromise
}

/** Saves one content document (admins only; enforced by firestore.rules). */
export async function saveContent(id: ContentDoc, data: Record<string, unknown>, uid: string) {
  const db = await getDb()
  const { doc, setDoc, serverTimestamp } = await import('firebase/firestore')
  const clean = JSON.parse(JSON.stringify(data)) as Record<string, unknown> // drops undefined values
  await setDoc(doc(db, 'content', id), { ...clean, updatedAt: serverTimestamp(), updatedBy: uid })
  await loadContent(true)
}

export const getContent = () => current

/** Whether the studio's saved content has loaded yet (for pages that only exist in it, like a new design). */
export const useContentReady = () => useSyncExternalStore(subscribe, () => ready, () => false)

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** Live site content: file values first, replaced by studio edits once loaded. */
export function useContent(): Content {
  return useSyncExternalStore(subscribe, getContent, () => defaultContent)
}
