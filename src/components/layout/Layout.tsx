import { AnimatePresence, motion } from 'framer-motion'
import { Suspense, useEffect } from 'react'
import { loadContent } from '../../content/store'
import { captureSource } from '../../lib/attribution'
import { useLocation, useOutlet } from 'react-router'
import { ConsentBanner } from './ConsentBanner'
import { CustomCursor } from './CustomCursor'
import { Footer } from './Footer'
import { Header } from './Header'
import { IntroLoader } from './IntroLoader'
import { MobileActionBar } from './MobileActionBar'
import { PageviewTracker } from './PageviewTracker'
import { ScrollManager } from './ScrollManager'
import { WhatsAppWidget } from './WhatsAppWidget'
import { InstallPrompt } from '../pwa/InstallPrompt'
import { setManifestFor } from '../../lib/pwa'

function PageFallback() {
  return <div className="min-h-[100svh]" aria-busy="true" />
}

export function Layout() {
  const location = useLocation()
  // Load the studio's saved content (contact details, projects, …) once the page is idle.
  useEffect(() => {
    captureSource()
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }
    if (w.requestIdleCallback) w.requestIdleCallback(() => void loadContent(), { timeout: 2500 })
    else setTimeout(() => void loadContent(), 1200)
  }, [])
  useEffect(() => setManifestFor(location.pathname), [location.pathname])
  // Capture the outlet so the exiting page keeps its own content during the transition.
  const outlet = useOutlet()
  // The studio admin is its own app: no public header, footer or WhatsApp button.
  const studio = location.pathname === '/studio' || location.pathname.startsWith('/studio/')
  return (
    <>
      <IntroLoader />
      <ScrollManager />
      <PageviewTracker />
      {!studio && <Header />}
      <AnimatePresence mode="wait" initial={false}>
        <motion.main
          id="main"
          key={studio ? '/studio' : location.pathname}
          tabIndex={-1}
          className="outline-none"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          <Suspense fallback={<PageFallback />}>
            {outlet}
          </Suspense>
        </motion.main>
      </AnimatePresence>
      {!studio && <Footer />}
      <MobileActionBar />
      {!studio && <WhatsAppWidget />}
      <InstallPrompt />
      <ConsentBanner />
      <CustomCursor />
    </>
  )
}
