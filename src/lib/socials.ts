import type { SiteContent } from '../content/types'

/** Social networks the studio can list. The studio types a handle or pastes a full profile link. */
export const SOCIAL_NETWORKS = [
  { id: 'instagram', label: 'Instagram', base: 'https://instagram.com/', example: 'isoeinteriors' },
  { id: 'facebook', label: 'Facebook', base: 'https://facebook.com/', example: 'isoeinteriors' },
  { id: 'tiktok', label: 'TikTok', base: 'https://www.tiktok.com/@', example: 'isoeinteriors' },
  { id: 'pinterest', label: 'Pinterest', base: 'https://pinterest.com/', example: 'isoeinteriors' },
  { id: 'linkedin', label: 'LinkedIn', base: 'https://www.linkedin.com/company/', example: 'isoe-interiors' },
  { id: 'youtube', label: 'YouTube', base: 'https://www.youtube.com/@', example: 'isoeinteriors' },
  { id: 'x', label: 'X (Twitter)', base: 'https://x.com/', example: 'isoeinteriors' },
  { id: 'threads', label: 'Threads', base: 'https://www.threads.net/@', example: 'isoeinteriors' },
  { id: 'houzz', label: 'Houzz', base: 'https://www.houzz.com/pro/', example: 'isoeinteriors' },
] as const

export type SocialId = (typeof SOCIAL_NETWORKS)[number]['id']
export const SOCIAL_IDS = SOCIAL_NETWORKS.map((n) => n.id) as SocialId[]

/** Turns "@name", "name" or a full link into a clean profile URL, or null if it isn't usable. */
export function socialUrl(id: SocialId, value: string | null | undefined): string | null {
  const v = value?.trim()
  if (!v) return null
  if (/^https?:\/\//i.test(v)) {
    try {
      const u = new URL(v)
      return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null
    } catch {
      return null
    }
  }
  const handle = v.replace(/^@/, '')
  if (!/^[\w.\-/]{1,100}$/.test(handle)) return null
  const net = SOCIAL_NETWORKS.find((n) => n.id === id)
  return net ? net.base + handle : null
}

/** What to show next to the network name, e.g. "@isoeinteriors" or "facebook.com/isoe". */
export function socialLabel(value: string): string {
  const v = value.trim()
  if (!/^https?:\/\//i.test(v)) return `@${v.replace(/^@/, '')}`
  return v.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '')
}

/** The studio's social accounts, in a fixed order, with links ready to use. Instagram, Pinterest and LinkedIn also live in their own older fields. */
export function socialLinks(site: SiteContent): { id: SocialId; label: string; value: string; href: string }[] {
  const all: Partial<Record<SocialId, string | null>> = { ...site.socials, instagram: site.instagram, pinterest: site.pinterest, linkedin: site.linkedin }
  return SOCIAL_NETWORKS.flatMap((n) => {
    const value = all[n.id]
    const href = socialUrl(n.id, value)
    return value && href ? [{ id: n.id, label: n.label, value: socialLabel(value), href }] : []
  })
}
