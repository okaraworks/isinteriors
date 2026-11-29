import { site } from '../config/site'
import * as budget from '../data/budget'
import { projects } from '../data/projects'
import { testimonials } from '../data/testimonials'
import type { Content } from './types'

/** Built-in values from the source files. Used until the studio saves its own in /studio/content. */
export const defaultContent: Content = {
  site: {
    phone: site.contact.phone,
    email: site.contact.email,
    whatsapp: site.contact.whatsapp,
    address: [...(site.contact.address ?? [])],
    hours: site.contact.hours,
    instagram: site.social.instagram,
    pinterest: site.social.pinterest,
    linkedin: site.social.linkedin,
    location: site.location,
    currency: { ...site.currency },
    currencyConfirmed: false,
  },
  projects: projects.map((p) => ({ ...p, rooms: [...p.rooms], sample: true })),
  testimonials: [...testimonials],
  budget: {
    projectTypes: budget.projectTypes.map((r) => ({ ...r })),
    scopes: budget.scopes.map((r) => ({ ...r })),
    finishes: budget.finishes.map((r) => ({ ...r })),
    designFeeShare: { ...budget.designFeeShare },
    rangeSpread: budget.rangeSpread,
    ratesConfirmed: false,
  },
  source: 'files',
}
