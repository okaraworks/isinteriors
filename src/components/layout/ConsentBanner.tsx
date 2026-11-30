import { AnimatePresence, motion } from 'framer-motion'
import { Check, ShieldCheck, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { firebaseEnabled, startAnalytics } from '../../lib/firebase'
import { CONSENT_KEY, trackPageview } from '../../lib/stats'
import { startClarity } from '../../lib/clarity'
import { integrations } from '../../config/integrations'
import { safeStorage } from '../../lib/storage'

const KEY = CONSENT_KEY

/** Analytics only loads after an explicit "Accept". Hidden when analytics isn't configured. */
export function ConsentBanner() {
  const available = firebaseEnabled || !!integrations.clarityId
  const [choice, setChoice] = useState<'granted' | 'denied' | null>(() => safeStorage.get(KEY, null))

  useEffect(() => {
    if (choice === 'granted') {
      void startAnalytics()
      startClarity()
    }
  }, [choice])

  const decide = (c: 'granted' | 'denied') => {
    safeStorage.set(KEY, c)
    setChoice(c)
    if (c === 'granted') void trackPageview(window.location.pathname)
  }

  return (
    <AnimatePresence>
      {available && choice === null && (
        <motion.div
          role="region"
          aria-label="Cookie preferences"
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-3xl border lg:inset-x-auto lg:left-6 lg:mx-0 lg:max-w-[27rem] border-line bg-ivory shadow-[0_24px_60px_-30px_rgba(69,56,47,0.5)] sm:bottom-6"
        >
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:gap-6 lg:flex-col lg:items-stretch lg:gap-5">
            <div className="flex items-start gap-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-beige text-espresso">
                <ShieldCheck className="h-5 w-5" strokeWidth={1.5} aria-hidden />
              </span>
              <div>
                <p className="font-display text-xl leading-tight">May we count your visit?</p>
                <p className="mt-1 text-sm text-ink-soft">
                  Anonymous visit stats: device type, browser, screen size, approximate city and the designs you save. No names or IP addresses. Microsoft Clarity may also show how pages are used. Nothing is collected unless you accept.{' '}
                  <Link to="/privacy" className="link-underline text-espresso">
                    Privacy notice
                  </Link>
                </p>
              </div>
            </div>
            <div className="flex shrink-0 gap-2 sm:flex-col lg:flex-row">
              <button onClick={() => decide('granted')} className="flex h-11 flex-1 items-center justify-center gap-2 bg-espresso px-5 text-xs font-semibold uppercase tracking-[0.16em] text-ivory hover:bg-bronze">
                <Check className="h-4 w-4" strokeWidth={1.8} aria-hidden /> Accept
              </button>
              <button onClick={() => decide('denied')} className="flex h-11 flex-1 items-center justify-center gap-2 border border-espresso/25 px-5 text-xs font-semibold uppercase tracking-[0.16em] hover:border-espresso">
                <X className="h-4 w-4" strokeWidth={1.8} aria-hidden /> Decline
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
