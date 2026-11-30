import { useSyncExternalStore } from 'react'
import { concepts } from '../data/concepts'
import { trackLike } from './stats'

/**
 * A visitor's taste, learned from small interactions: saving or passing on a
 * design, time spent on a design page, and the style finder result. It lives
 * only in this browser (localStorage). A "like" is also counted anonymously in
 * the studio's stats, but only if the visitor accepted analytics.
 */
export interface TastePick {
  /** "colour" for a palette tone, "material" for a finish. */
  kind: 'colour' | 'material'
  name: string
  hex: string
  /** The collection it came from. */
  slug: string
}
export interface Taste {
  scores: Record<string, number>
  saved: string[]
  passed: string[]
  /** Colours and materials the visitor tapped "love" on. */
  picks: TastePick[]
  /** How many "this or that" rounds they've played (for the meter's confidence). */
  rounds: number
}
const KEY = 'isoe:taste'
const empty: Taste = { scores: {}, saved: [], passed: [], picks: [], rounds: 0 }
const listeners = new Set<() => void>()

function read(): Taste {
  try {
    const t = JSON.parse(localStorage.getItem(KEY) || 'null') as Taste | null
    return t && typeof t === 'object'
      ? { scores: t.scores ?? {}, saved: t.saved ?? [], passed: t.passed ?? [], picks: Array.isArray(t.picks) ? t.picks.slice(0, 24) : [], rounds: Number(t.rounds) || 0 }
      : empty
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

/** "This or that": the chosen room gains, the other loses a little. */
export function notePick(winner: string, loser: string) {
  commit({ ...bump(bump(current, winner, 2), loser, -1), rounds: current.rounds + 1 })
}

export const isPicked = (t: Taste, kind: TastePick['kind'], name: string) => t.picks.some((p) => p.kind === kind && p.name === name)

/** Love (or un-love) one colour or material. It also nudges its collection. */
export function togglePick(p: TastePick) {
  const on = isPicked(current, p.kind, p.name)
  const picks = on ? current.picks.filter((x) => !(x.kind === p.kind && x.name === p.name)) : [p, ...current.picks].slice(0, 24)
  commit({ ...bump(current, p.slug, on ? -1 : 1), picks })
}

export const resetTaste = () => commit(empty)

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
export const useTaste = () => useSyncExternalStore(subscribe, () => current, () => empty)

/** Concepts ordered by the visitor's taste (stable for ties). */
export function rankConcepts(t: Taste) {
  return [...concepts].map((c, i) => ({ c, i, s: t.scores[c.slug] ?? 0 })).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.c)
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

/**
 * The visitor's style mix: each liked collection's share of the positive
 * scores, e.g. 70% Warm minimalism, 20% Organic modern. Styles with no
 * positive score are left out.
 */
export function tasteMix(t: Taste, limit = 3) {
  const pos = concepts.map((c) => ({ c, s: Math.max(0, t.scores[c.slug] ?? 0) })).filter((x) => x.s > 0)
  const total = pos.reduce((a, x) => a + x.s, 0)
  if (!total) return []
  const ranked = pos.sort((a, b) => b.s - a.s).map((x) => ({ concept: x.c, pct: (x.s / total) * 100 }))
  // Round so the shown numbers add up to 100.
  const floors = ranked.map((r) => Math.floor(r.pct))
  let left = 100 - floors.reduce((a, b) => a + b, 0)
  ranked
    .map((r, i) => ({ i, frac: r.pct - floors[i] }))
    .sort((a, b) => b.frac - a.frac)
    .forEach(({ i }) => left-- > 0 && floors[i]++)
  return ranked.map((r, i) => ({ concept: r.concept, pct: floors[i] })).slice(0, limit)
}

/** Lines for the studio's inquiry: style mix, saved designs, loved colours and materials (max 12). */
export function tasteLikes(t: Taste): string[] {
  const mix = tasteMix(t, 2).map((m) => `${m.pct}% ${m.concept.style}`)
  const saved = t.saved.map((s) => concepts.find((c) => c.slug === s)?.name).filter((n): n is string => !!n)
  const picks = t.picks.map((p) => `${p.kind === 'colour' ? 'Colour' : 'Material'}: ${p.name}`)
  // Inquiry lines are capped at 60 characters, so drop the second style if it doesn't fit.
  const style = mix.length ? (`Style: ${mix.join(', ')}`.length <= 60 ? `Style: ${mix.join(', ')}` : `Style: ${mix[0]}`) : null
  return [...(style ? [style] : []), ...saved, ...picks].slice(0, 12)
}
