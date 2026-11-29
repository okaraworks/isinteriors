import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { firebaseEnabled } from '../../lib/firebase'
import { promptInstall, useInstall } from '../../lib/pwa'
import { CONSENT_KEY } from '../../lib/stats'
import { safeStorage } from '../../lib/storage'
import { integrations } from '../../config/integrations'

const DISMISS_KEY = 'isoe:install-dismissed'
const SNOOZE = 30 * 24 * 3600 * 1000
const DELAY = 40_000

/** iOS "Share" glyph, so the hint matches what people see in Safari. */
export function ShareIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="inline-block -translate-y-px">
      <path d="M12 3v12M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
    </svg>
  )
}

/**
 * A small, dismissible "Add ISOE to your home screen" card for the public site.
 * Appears once a visitor has spent a little time on the site, never over the cookie
 * banner or on the studio pages, and stays away for 30 days after "Not now".
 */
export function InstallPrompt() {
  const { canPrompt, ios, installed } = useInstall()
  const { pathname } = useLocation()
  const [ready, setReady] = useState(false)
  const [dismissed, setDismissed] = useState(() => Date.now() - safeStorage.get<number>(DISMISS_KEY, 0) < SNOOZE)
  const consentPending = () => (firebaseEnabled || !!integrations.clarityId) && safeStorage.get(CONSENT_KEY, null) === null

  useEffect(() => {
    if (dismissed || installed || ready) return
    const start = Date.now()
    const t = window.setInterval(() => {
      if (Date.now() - start >= DELAY && !consentPending()) {
        setReady(true)
        window.clearInterval(t)
      }
    }, 2000)
    return () => window.clearInterval(t)
  }, [dismissed, installed, ready])

  const studio = pathname === '/studio' || pathname.startsWith('/studio/')
  const show = ready && !dismissed && !installed && !studio && (canPrompt || ios)

  const close = () => {
    safeStorage.set(DISMISS_KEY, Date.now())
    setDismissed(true)
  }
  const install = async () => {
    const ok = await promptInstall()
    if (!ok) close()
  }

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          role="dialog"
          aria-label="Install the ISOE Interiors app"
          initial={{ y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 24, opacity: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className={`fixed left-4 right-4 z-[35] border border-line bg-ivory p-4 shadow-[0_12px_40px_-12px_rgb(69_56_47/0.35)] print:hidden sm:left-6 sm:right-auto sm:max-w-sm lg:bottom-6 ${
            // Sit above the phone/tablet quick-action bar (hidden on the booking page and on large screens).
            pathname.startsWith('/book-a-site-visit') ? 'bottom-4' : 'bottom-[calc(5.75rem+env(safe-area-inset-bottom))]'
          }`}
        >
          <div className="flex items-start gap-3">
            <img src="/icons/icon-192.png" alt="" width={44} height={44} className="size-11 shrink-0 rounded-[10px] border border-line" />
            <div className="min-w-0 text-sm">
              <p className="font-medium text-espresso">Keep ISOE on your home screen</p>
              {ios && !canPrompt ? (
                <p className="mt-1 text-ink-soft">
                  Tap <ShareIcon /> <span className="sr-only">Share</span> then <strong className="font-medium text-espresso">Add to Home Screen</strong>.
                </p>
              ) : (
                <p className="mt-1 text-ink-soft">Open our designs in one tap, and book a site visit faster.</p>
              )}
            </div>
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <button type="button" onClick={close} className="px-3 py-2 text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-ink-soft hover:text-espresso">
              {ios && !canPrompt ? 'Got it' : 'Not now'}
            </button>
            {canPrompt && (
              <button type="button" onClick={() => void install()} className="bg-espresso px-4 py-2 text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-ivory">
                Install
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Compact install control for the studio sidebar: "Install studio app", or the iOS steps. */
export function StudioInstallButton() {
  const { canPrompt, ios, installed } = useInstall()
  const [hint, setHint] = useState(false)
  if (installed || (!canPrompt && !ios)) return null
  return (
    <div className="relative text-xs text-ink-soft">
      <button type="button" className="border border-line px-3 py-1.5 font-semibold uppercase tracking-[0.14em] hover:border-espresso hover:text-espresso" onClick={() => (canPrompt ? void promptInstall() : setHint((h) => !h))} aria-expanded={canPrompt ? undefined : hint}>
        Install studio app
      </button>
      {hint && (
        <p className="absolute left-0 top-full z-20 mt-2 w-60 border border-line bg-ivory p-3 shadow-md">
          In Safari, tap <ShareIcon /> <span className="sr-only">Share</span> then <strong className="font-medium text-espresso">Add to Home Screen</strong>.
        </p>
      )}
    </div>
  )
}
