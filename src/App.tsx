import { MotionConfig } from 'framer-motion'
import { lazy, type ComponentType } from 'react'
import { BrowserRouter, HashRouter, Route, Routes } from 'react-router'
import { Layout } from './components/layout/Layout'
import { SmoothScroll } from './components/layout/SmoothScroll'
import Home from './pages/Home'
import OfflinePage from './components/pwa/OfflinePage'

// Secondary routes are code-split so the homepage loads first. Offline, a page that
// was never opened (so isn't saved by the service worker) shows a friendly notice.
function page(load: () => Promise<{ default: ComponentType }>) {
  return lazy<ComponentType>(() =>
    load().catch((err) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return { default: OfflinePage }
      throw err
    }),
  )
}

const Designs = page(() => import('./pages/Designs'))
const DesignDetail = page(() => import('./pages/DesignDetail'))
const Services = page(() => import('./pages/Services'))
const Projects = page(() => import('./pages/Projects'))
const BookVisit = page(() => import('./pages/BookVisit'))
const Privacy = page(() => import('./pages/Privacy'))
const StudioInquiries = page(() => import('./pages/StudioInquiries'))
const StudioContent = page(() => import('./pages/StudioContent'))
const StudioMarketing = page(() => import('./pages/StudioMarketing'))
const StudioSuppliers = page(() => import('./pages/StudioSuppliers'))
const StudioVisitors = page(() => import('./pages/StudioVisitors'))
const CompanyProfile = page(() => import('./pages/CompanyProfile'))
const StudioOverview = page(() => import('./pages/StudioOverview'))
const StudioStats = page(() => import('./pages/StudioStats'))
const StudioMoodImages = page(() => import('./pages/StudioMoodImages'))
const StudioProjects = page(() => import('./pages/StudioProjects'))
const StudioProject = page(() => import('./pages/StudioProject'))
const ClientProgress = page(() => import('./pages/ClientProgress'))
const NotFound = page(() => import('./pages/NotFound'))

const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <Router>
        <SmoothScroll>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="designs" element={<Designs />} />
              <Route path="designs/:slug" element={<DesignDetail />} />
              <Route path="services" element={<Services />} />
              <Route path="projects" element={<Projects />} />
              <Route path="book-a-site-visit" element={<BookVisit />} />
              <Route path="privacy" element={<Privacy />} />
              <Route path="studio" element={<StudioOverview />} />
              <Route path="studio/stats" element={<StudioStats />} />
              <Route path="studio/inquiries" element={<StudioInquiries />} />
              <Route path="studio/content" element={<StudioContent />} />
              <Route path="studio/marketing" element={<StudioMarketing />} />
              <Route path="studio/suppliers" element={<StudioSuppliers />} />
              <Route path="studio/visitors" element={<StudioVisitors />} />
              <Route path="studio/mood-images" element={<StudioMoodImages />} />
              <Route path="studio/projects" element={<StudioProjects />} />
              <Route path="studio/projects/:id" element={<StudioProject />} />
              <Route path="progress/:token" element={<ClientProgress />} />
              <Route path="company-profile" element={<CompanyProfile />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </SmoothScroll>
      </Router>
    </MotionConfig>
  )
}
