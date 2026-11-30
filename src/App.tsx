import { MotionConfig } from 'framer-motion'
import { lazy } from 'react'
import { BrowserRouter, HashRouter, Route, Routes } from 'react-router'
import { Layout } from './components/layout/Layout'
import { SmoothScroll } from './components/layout/SmoothScroll'
import Home from './pages/Home'

// Secondary routes are code-split so the homepage loads first.
const Designs = lazy(() => import('./pages/Designs'))
const DesignDetail = lazy(() => import('./pages/DesignDetail'))
const Services = lazy(() => import('./pages/Services'))
const Projects = lazy(() => import('./pages/Projects'))
const BookVisit = lazy(() => import('./pages/BookVisit'))
const Privacy = lazy(() => import('./pages/Privacy'))
const StudioInquiries = lazy(() => import('./pages/StudioInquiries'))
const StudioContent = lazy(() => import('./pages/StudioContent'))
const StudioMarketing = lazy(() => import('./pages/StudioMarketing'))
const StudioSuppliers = lazy(() => import('./pages/StudioSuppliers'))
const StudioVisitors = lazy(() => import('./pages/StudioVisitors'))
const CompanyProfile = lazy(() => import('./pages/CompanyProfile'))
const StudioOverview = lazy(() => import('./pages/StudioOverview'))
const StudioStats = lazy(() => import('./pages/StudioStats'))
const StudioMoodImages = lazy(() => import('./pages/StudioMoodImages'))
const NotFound = lazy(() => import('./pages/NotFound'))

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
              <Route path="company-profile" element={<CompanyProfile />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </SmoothScroll>
      </Router>
    </MotionConfig>
  )
}
