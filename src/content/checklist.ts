import { firebaseEnabled } from '../lib/firebase'
import { integrations, REPO_VARIABLES_URL } from '../config/integrations'
import type { Content } from './types'

export interface ChecklistItem {
  id: string
  group: 'Studio details' | 'Portfolio' | 'Pricing' | 'Service keys'
  label: string
  done: boolean
  /** What to do, in one sentence. */
  how: string
  /** In-page anchor (#…) or external URL. */
  href: string
  optional?: boolean
}

/** What the studio still has to fill in. Studio details/portfolio/pricing are editable here; service keys are build-time. */
export function setupChecklist(c: Content): ChecklistItem[] {
  const s = c.site
  const real = c.projects.filter((p) => !p.sample)
  const keyHow = (name: string) => `Add the GitHub variable ${name}, then re-run the deploy.`
  return [
    { id: 'phone', group: 'Studio details', label: 'Studio phone', done: !!s.phone, how: 'Shown in the footer and on the booking page.', href: '#details' },
    { id: 'whatsapp', group: 'Studio details', label: 'WhatsApp number', done: !!s.whatsapp, how: 'Powers the floating WhatsApp button.', href: '#details' },
    { id: 'email', group: 'Studio details', label: 'Studio email', done: !!s.email, how: 'Shown in the footer and on the booking page.', href: '#details' },
    { id: 'address', group: 'Studio details', label: 'Studio address', done: s.address.length > 0, how: 'Shown in the footer and above the map.', href: '#details' },
    { id: 'map', group: 'Studio details', label: 'Map pin', done: !!s.location, how: 'Latitude and longitude for the OpenStreetMap map.', href: '#details' },
    { id: 'hours', group: 'Studio details', label: 'Opening hours', done: !!s.hours, how: 'One line, e.g. "Mon–Fri 9am–6pm".', href: '#details', optional: true },
    { id: 'instagram', group: 'Studio details', label: 'Instagram handle', done: !!s.instagram, how: 'Links the Instagram section and footer.', href: '#details', optional: true },
    { id: 'currency', group: 'Pricing', label: 'Currency', done: s.currencyConfirmed, how: `Currently ${s.currency.code}. Pick yours and save.`, href: '#details' },
    { id: 'rates', group: 'Pricing', label: 'Budget estimator rates', done: c.budget.ratesConfirmed, how: 'Replace the placeholder rates with your own, then tick "These are our real rates".', href: '#budget' },
    { id: 'projects', group: 'Portfolio', label: 'Your real projects', done: real.length > 0, how: real.length ? `${real.length} added.` : 'Add at least one completed project and remove the samples.', href: '#projects' },
    { id: 'samples', group: 'Portfolio', label: 'Remove sample projects', done: real.length > 0 && c.projects.every((p) => !p.sample), how: 'Delete the illustrative samples once your own projects are in.', href: '#projects' },
    { id: 'photos', group: 'Portfolio', label: 'Project photos / video', done: real.some((p) => p.cover), how: 'Upload a cover photo or video for each project (Cloudinary).', href: '#projects' },
    { id: 'design-photos', group: 'Portfolio', label: 'Photos for your designs', done: c.designs.some((d) => !d.hidden && d.cover), how: 'Add a cover photo to each design collection so it shows your real work instead of an illustration.', href: '#designs', optional: true },
    { id: 'testimonials', group: 'Portfolio', label: 'Client testimonials', done: c.testimonials.length > 0, how: 'Add genuine quotes, with each client’s permission.', href: '#testimonials', optional: true },
    { id: 'booking', group: 'Service keys', label: 'Online booking (Cal.com / Calendly)', done: !!(integrations.calLink || integrations.calendlyUrl), how: keyHow('VITE_CAL_LINK'), href: REPO_VARIABLES_URL },
    { id: 'email-alerts', group: 'Service keys', label: 'Inquiry email alerts (EmailJS / Formspree)', done: !!(integrations.emailjs || integrations.formspreeId), how: keyHow('VITE_FORMSPREE_FORM_ID (or the three VITE_EMAILJS_* values)'), href: REPO_VARIABLES_URL },
    { id: 'cloudinary', group: 'Service keys', label: 'Cloudinary uploads', done: !!integrations.cloudinary?.uploadPreset, how: keyHow('VITE_CLOUDINARY_UPLOAD_PRESET (an unsigned preset)'), href: REPO_VARIABLES_URL },
    { id: 'clarity', group: 'Service keys', label: 'Microsoft Clarity heatmaps', done: !!integrations.clarityId, how: keyHow('VITE_CLARITY_PROJECT_ID'), href: REPO_VARIABLES_URL, optional: true },
    { id: 'gsc', group: 'Service keys', label: 'Google Search Console', done: !!integrations.googleVerification, how: keyHow('VITE_GOOGLE_SITE_VERIFICATION'), href: REPO_VARIABLES_URL, optional: true },
    { id: 'bing', group: 'Service keys', label: 'Bing Webmaster Tools', done: !!integrations.bingVerification, how: keyHow('VITE_BING_SITE_VERIFICATION'), href: REPO_VARIABLES_URL, optional: true },
    { id: 'appcheck', group: 'Service keys', label: 'Spam protection (App Check)', done: !!integrations.appCheckKey, how: keyHow('VITE_FIREBASE_APPCHECK_SITE_KEY (reCAPTCHA v3 site key)'), href: REPO_VARIABLES_URL, optional: true },
    { id: 'firebase', group: 'Service keys', label: 'Firebase connected', done: firebaseEnabled, how: 'Set in the deploy workflow.', href: REPO_VARIABLES_URL },
  ]
}
