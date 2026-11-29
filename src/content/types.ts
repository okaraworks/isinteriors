import type { Project } from '../data/projects'
import type { Testimonial } from '../data/testimonials'

/** A photo or video hosted on Cloudinary (or the site itself). */
export interface Media {
  url: string
  type: 'image' | 'video'
  alt?: string
}

export interface ProjectContent extends Project {
  /** Main image/video. Replaces the illustrated scene when set. */
  cover?: Media
  /** Extra photos/videos shown on the Projects page. */
  gallery?: Media[]
  /** True for the built-in illustrative samples. */
  sample?: boolean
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

export interface Content {
  site: SiteContent
  projects: ProjectContent[]
  testimonials: Testimonial[]
  budget: BudgetContent
  /** Where the values came from: built-in files only, or the studio's saved edits. */
  source: 'files' | 'studio'
}

export type ContentDoc = 'site' | 'projects' | 'testimonials' | 'budget'
