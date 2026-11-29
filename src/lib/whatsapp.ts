import { getContent } from '../content/store'

/** Returns a wa.me deep link, or null when no studio number is configured. */
export function whatsappLink(message: string, number: string | null = getContent().site.whatsapp): string | null {
  const n = number?.replace(/\D/g, '')
  if (!n) return null
  return `https://wa.me/${n}?text=${encodeURIComponent(message)}`
}

export const whatsappMessages = {
  general: 'Hello ISOE Interiors, I would like to talk about an interior design project.',
  siteVisit: 'Hello ISOE Interiors, I would like to book a site visit.',
  design: (name: string) => `Hello ISOE Interiors, I am interested in the ${name} design concept.`,
}
