import { useSyncExternalStore } from 'react'

/** Chrome / Edge / Samsung Internet install event (not in the TS DOM lib yet). */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type State = { canPrompt: boolean; installed: boolean }

let deferred: BeforeInstallPromptEvent | null = null
let state: State = { canPrompt: false, installed: false }
const listeners = new Set<() => void>()
const set = (next: Partial<State>) => {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

export const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true)

/** iPhone / iPad Safari, which has no install prompt: people use Share → Add to Home Screen. */
export const isIOS = () => {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  const iDevice = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  return iDevice && !/crios|fxios|edgios/i.test(ua) && !isStandalone()
}

/** Registers the service worker and starts listening for the install prompt. Call once at startup. */
export function initPwa() {
  if (typeof window === 'undefined') return
  state = { ...state, installed: isStandalone() }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as BeforeInstallPromptEvent
    set({ canPrompt: true })
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    set({ canPrompt: false, installed: true })
  })
  // Only production web builds get a service worker (not dev, not the single-file preview).
  if (import.meta.env.PROD && import.meta.env.VITE_ROUTER !== 'hash' && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', () => void navigator.serviceWorker.register('/sw.js').catch(() => undefined))
  }
}

/** Shows the browser's own install dialog. Resolves true if the person installed. */
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false
  const e = deferred
  deferred = null
  set({ canPrompt: false })
  await e.prompt()
  const { outcome } = await e.userChoice
  return outcome === 'accepted'
}

/** Use the studio's own app manifest while on /studio, so staff can install "ISOE Studio" separately. */
export function setManifestFor(pathname: string) {
  const href = pathname === '/studio' || pathname.startsWith('/studio/') ? '/manifest-studio.webmanifest' : '/manifest.webmanifest'
  if (typeof document !== 'undefined') {
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')
    if (link && link.getAttribute('href') !== href) link.setAttribute('href', href)
  }
}

export function useInstall() {
  const s = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
    () => state,
  )
  return { ...s, ios: !s.installed && isIOS() }
}
