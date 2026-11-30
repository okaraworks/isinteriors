import { getDesigns } from '../content/designs'
import { useSyncExternalStore } from 'react'
import { trackLike } from './stats'

/**
 * A visitor's taste, learned from small interactions: saving or passing on a
 * design, time spent on a design page, and the style finder result. It lives
 * only in this browser (localStorage). A "like" is also counted anonymously in
 * the studio's stats, but only if the visitor accepted analytics.
 */
interface Taste {
  scores: Record<string, number>
  saved: string[]
  passed: string[]
}
const KEY = 'isoe:taste'
const empty: Taste = { scores: {}, saved: [], passed: [] }
const listeners = new Set<() => void>()

function read(): Taste {
  try {
    const t = JSON.parse(localStorage.getItem(KEY) || 'null') as Taste | null
    return t && typeof t === 'object' ? { scores: t.scores ?? {}, saved: t.saved ?? [], passed: t.passed ?? [] } : empty
  } catch {
    return empty
  }
}
let current = read()

function commit(next: Taste) {
  current = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* storage unavailable */
  }
  listeners.forEach((l) => l())
}

const bump = (t: Taste, slug: string, by: number): Taste => ({ ...t, scores: { ...t.scores, [slug]: Math.max(-6, Math.min(12, (t.scores[slug] ?? 0) + by)) } })

export function toggleSave(slug: string) {
  const saved = current.saved.includes(slug)
  let t = bump(current, slug, saved ? -3 : 3)
  t = { ...t, saved: saved ? t.saved.filter((s) => s !== slug) : [...t.saved, slug], passed: t.passed.filter((s) => s !== slug) }
  commit(t)
  if (!saved) trackLike(slug)
}

export function togglePass(slug: string) {
  const passed = current.passed.includes(slug)
  let t = bump(current, slug, passed ? 2 : -2)
  t = { ...t, passed: passed ? t.passed.filter((s) => s !== slug) : [...t.passed, slug], saved: t.saved.filter((s) => s !== slug) }
  if (!passed && current.saved.includes(slug)) t = bump(t, slug, -3)
  commit(t)
}

/** Lingering on a design page is a mild signal (once per page view). */
export const noteDwell = (slug: string) => commit(bump(current, slug, 1))

/** The style finder's ranking feeds the profile too. */
export function noteQuiz(ranked: string[]) {
  let t = current
  ranked.slice(0, 2).forEach((slug, i) => (t = bump(t, slug, i === 0 ? 2 : 1)))
  commit(t)
}

export const resetTaste = () => commit(empty)

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
export const useTaste = () => useSyncExternalStore(subscribe, () => current, () => empty)

/** Concepts ordered by the visitor's taste (stable for ties). */
export function rankConcepts(t: Taste) {
  return [...getDesigns()].map((c, i) => ({ c, i, s: t.scores[c.slug] ?? 0 })).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.c)
}

export const hasTaste = (t: Taste) => Object.values(t.scores).some((s) => s > 0)

/** A short description: top style + the colours and materials it leans towards. */
export function tasteSummary(t: Taste) {
  const top = rankConcepts(t).filter((c) => (t.scores[c.slug] ?? 0) > 0).slice(0, 2)
  if (!top.length) return null
  return {
    concepts: top,
    styles: [...new Set(top.map((c) => c.style))],
    colours: [...new Set(top.flatMap((c) => c.palette.slice(0, 2).map((p) => p.name)))].slice(0, 4),
    materials: [...new Set(top.flatMap((c) => c.materials.slice(0, 2).map((m) => m.name)))].slice(0, 4),
  }
}
