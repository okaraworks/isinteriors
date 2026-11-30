import type { Project } from '../data/projects'
import type { Testimonial } from '../data/testimonials'
import type { DesignConcept } from '../data/concepts'

/** A photo or video hosted on Cloudinary (or the site itself). */
export interface Media {
  url: string
  type: 'image' | 'video'
  alt?: string
  /** Pre-sized versions for files hosted on the site, e.g. "/a-640.webp 640w, /a-1080.webp 1080w". */
  srcSet?: string
}

export type ProjectContent = Project
export type DesignContent = DesignConcept

export interface ServiceArea {
  name: string
  lat: number
  lng: number
  radiusKm: number
}

export interface SiteContent {
  phone: string | null
  email: string | null
  whatsapp: string | null
  address: string[]
  hours: string | null
  instagram: string | null
  pinterest: string | null
  linkedin: string | null
  location: { lat: number; lng: number } | null
  /** Areas the studio covers, drawn as circles on the map. */
  serviceAreas: ServiceArea[]
  currency: { code: string; locale: string }
  /** True once the studio has confirmed the currency (defaults are a guess). */
  currencyConfirmed: boolean
}

export interface BudgetRow {
  id: string
  label: string
  note?: string
  factor?: number
  rate?: number
}

export interface BudgetContent {
  projectTypes: (BudgetRow & { factor: number })[]
  scopes: (BudgetRow & { note: string; rate: number })[]
  finishes: (BudgetRow & { note: string; factor: number })[]
  designFeeShare: { low: number; high: number }
  rangeSpread: number
  /** True once the studio has replaced the placeholder rates. */
  ratesConfirmed: boolean
}

export interface MarketingContent {
  /** Slim bar at the top of every page (offers, news). */
  announcement: { active: boolean; text: string; linkLabel: string; href: string }
  /** Overrides for the home page's search-result title and description. */
  homeTitle: string | null
  homeDescription: string | null
  /** Company profile page (/company-profile). */
  profileIntro: string | null
  profileHighlights: string[]
}

export interface Content {
  site: SiteContent
  projects: ProjectContent[]
  /** Design collections, in the order shown on the site (hidden ones included). */
  designs: DesignContent[]
  testimonials: Testimonial[]
  budget: BudgetContent
  marketing: MarketingContent
  /** Where the values came from: built-in files only, or the studio's saved edits. */
  source: 'files' | 'studio'
}

export type ContentDoc = 'site' | 'projects' | 'designs' | 'testimonials' | 'budget' | 'marketing'
