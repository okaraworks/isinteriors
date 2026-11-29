/**
 * First-party, privacy-respecting site statistics stored in Firestore.
 *
 * • Runs only after the visitor accepts analytics in the consent banner.
 * • Stores no IDs, IPs, cookies or user agents: each event is one anonymous
 *   document { type, path, design, device, browser, os, screen size, referrer
 *   host, newVisitor, day }, plus approximate city/region/country on the first
 *   page view of a visit (looked up from the IP by GeoJS; the IP itself is never stored).
 * • "Visitors" are unique per browser per day (a date in localStorage).
 * • Free-tier cost: one Firestore write per page view (Spark allows 20,000
 *   writes/day); the dashboard reads one document per event in the chosen
 *   range (Spark allows 50,000 reads/day).
 */
import { firebaseEnabled, getDb } from './firebase'

export const CONSENT_KEY = 'isoe:analytics-consent'
export type StatEventType = 'pageview' | 'form_start' | 'form_submit' | 'like'

export function hasConsent() {
  try {
    return JSON.parse(localStorage.getItem(CONSENT_KEY) ?? 'null') === 'granted'
  } catch {
    return false
  }
}

const today = () => new Date().toISOString().slice(0, 10)

function device(): 'mobile' | 'tablet' | 'desktop' {
  const w = Math.min(window.screen?.width ?? window.innerWidth, window.innerWidth)
  const coarse = window.matchMedia('(pointer: coarse)').matches
  if (coarse && w < 768) return 'mobile'
  if (coarse && w < 1280) return 'tablet'
  return 'desktop'
}

let firstInSession = true
function referrer(): string | null {
  if (!firstInSession) return null
  firstInSession = false
  try {
    if (sessionStorage.getItem('isoe:ref-sent')) return null
    sessionStorage.setItem('isoe:ref-sent', '1')
  } catch {
    /* ignore */
  }
  if (!document.referrer) return 'direct'
  try {
    const host = new URL(document.referrer).hostname.replace(/^www\./, '')
    return host === location.hostname.replace(/^www\./, '') ? null : host.slice(0, 80)
  } catch {
    return 'direct'
  }
}

function newVisitorToday() {
  try {
    if (localStorage.getItem('isoe:last-visit') === today()) return false
    localStorage.setItem('isoe:last-visit', today())
    return true
  } catch {
    return false
  }
}

function browser(): string {
  const ua = navigator.userAgent
  if (/SamsungBrowser/i.test(ua)) return 'Samsung Internet'
  if (/OPR\/|Opera/i.test(ua)) return 'Opera'
  if (/Edg\//i.test(ua)) return 'Edge'
  if (/FxiOS|Firefox/i.test(ua)) return 'Firefox'
  if (/CriOS|Chrome/i.test(ua)) return 'Chrome'
  if (/Safari/i.test(ua)) return 'Safari'
  return 'Other'
}

function os(): string {
  const ua = navigator.userAgent
  if (/Android/i.test(ua)) return 'Android'
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return 'iOS'
  if (/Windows/i.test(ua)) return 'Windows'
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macOS'
  if (/CrOS/i.test(ua)) return 'ChromeOS'
  if (/Linux/i.test(ua)) return 'Linux'
  return 'Other'
}

/** Screen size, rounded to the nearest 10 px so it can't single anyone out. */
const screenSize = () => `${Math.round((window.screen?.width ?? innerWidth) / 10) * 10}x${Math.round((window.screen?.height ?? innerHeight) / 10) * 10}`

type Geo = { country: string | null; region: string | null; city: string | null }
const GEO_KEY = 'isoe:geo'
const s80 = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 80) : null)

/** Approximate location from the visitor's IP via GeoJS (free, no key). Only called after consent; IP is not kept. */
async function approxLocation(): Promise<Geo | null> {
  try {
    const cached = sessionStorage.getItem(GEO_KEY)
    if (cached) return JSON.parse(cached) as Geo
  } catch {
    /* ignore */
  }
  try {
    const ctl = new AbortController()
    const t = setTimeout(() => ctl.abort(), 3000)
    const res = await fetch('https://get.geojs.io/v1/ip/geo.json', { signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
    clearTimeout(t)
    if (!res.ok) return null
    const j = (await res.json()) as Record<string, unknown>
    const geo: Geo = { country: s80(j.country), region: s80(j.region), city: s80(j.city) }
    try {
      sessionStorage.setItem(GEO_KEY, JSON.stringify(geo))
    } catch {
      /* ignore */
    }
    return geo
  } catch {
    return null
  }
}

async function write(type: StatEventType, extra: { path?: string; design?: string | null; inquiryType?: string | null } = {}) {
  if (!firebaseEnabled || !hasConsent()) return
  try {
    const db = await getDb()
    const { addDoc, collection, serverTimestamp } = await import('firebase/firestore')
    const path = (extra.path ?? location.pathname).slice(0, 120)
    const ref = type === 'pageview' ? referrer() : null
    // Location is looked up once per visit, on its first page view.
    const geo = ref !== null ? await approxLocation() : null
    await addDoc(collection(db, 'events'), {
      type,
      path,
      design: extra.design ?? (path.match(/^\/designs\/([a-z-]+)/)?.[1] ?? null),
      inquiryType: extra.inquiryType ?? null,
      device: device(),
      referrer: ref,
      browser: browser(),
      os: os(),
      screen: screenSize(),
      country: geo?.country ?? null,
      region: geo?.region ?? null,
      city: geo?.city ?? null,
      newVisitor: type === 'pageview' ? newVisitorToday() : false,
      day: today(),
      createdAt: serverTimestamp(),
    })
  } catch (e) {
    if (import.meta.env.DEV) console.warn('[stats]', e)
  }
}

export const trackPageview = (path: string) => write('pageview', { path })
let started = false
export const trackFormStart = () => {
  if (started) return
  started = true
  void write('form_start', { path: '/book-a-site-visit' })
}
export const trackFormSubmit = (inquiryType: string) => {
  started = false
  void write('form_submit', { path: '/book-a-site-visit', inquiryType })
}

/** A visitor saved a design (♥). Counted only with analytics consent. */
export const trackLike = (design: string) => void write('like', { design })
