import type { RoomKind } from '../components/art/RoomScene'
import type { Media } from '../content/types'

/**
 * SAMPLE PROJECTS — illustrative case studies that show how the portfolio
 * will present real work. Replace with the studio's completed projects and
 * photography. They intentionally name no real clients or addresses.
 */
export interface Project {
  slug: string
  title: string
  category: 'Residential' | 'Commercial' | 'Hospitality'
  type: string
  year: string
  area: string
  scope: string
  conceptSlug: string
  rooms: RoomKind[]
  brief: string
  /** Main photo/video. Replaces the illustrated scene when set. */
  cover?: Media
  /** Extra photos/videos shown on the Projects page. */
  gallery?: Media[]
  /** True for the illustrative sample case studies. */
  sample?: boolean
}

const office = (name: string, w: number, alt: string): Media => ({
  url: `/projects/office-lounge/${name}-${w}.webp`,
  srcSet: `/projects/office-lounge/${name}-640.webp 640w, /projects/office-lounge/${name}-${w}.webp ${w}w`,
  type: 'image',
  alt,
})

export const projects: Project[] = [
  {
    slug: 'office-lounge',
    title: 'Office Lounge',
    category: 'Commercial',
    type: 'Office lounge',
    year: '',
    area: '',
    scope: '',
    conceptSlug: '',
    rooms: [],
    brief: 'Stone-effect wall panels and dark oak joinery, warmed by burnt-orange seating, concealed cove lighting and large-format art.',
    cover: office('lounge-art', 899, 'Office lounge with an orange leather lounge chair, a grey sofa and a large painting of two men walking'),
    gallery: [
      office('media-wall', 1080, 'Media wall in stone-effect panels and dark oak, with orange lounge chairs and a glass coffee table'),
      office('bonsai-corner', 1080, 'Sculptural orange chair beside a bonsai in a black planter against grey stone panels'),
      office('stone-wall', 899, 'Textured stone feature wall with a framed painting, orange sofas and a faceted side table'),
    ],
  },
  {
    slug: 'linden-residence',
    title: 'The Linden Residence',
    category: 'Residential',
    type: 'Family home, full interior',
    year: 'Sample',
    sample: true,
    area: '420 m²',
    scope: 'Full interior design, joinery, furnishing',
    conceptSlug: 'quiet-ivory',
    rooms: ['living', 'bedroom', 'dining'],
    brief: 'A light, tonal family home with generous built-in storage so living spaces stay calm.',
  },
  {
    slug: 'atelier-nine',
    title: 'Atelier Nine Offices',
    category: 'Commercial',
    type: 'Creative workplace',
    year: 'Sample',
    sample: true,
    area: '650 m²',
    scope: 'Workplace strategy, fit-out design',
    conceptSlug: 'gallery-loft',
    rooms: ['office', 'kitchen', 'lobby'],
    brief: 'An open studio zoned with steel glazing and walnut joinery rather than walls.',
  },
  {
    slug: 'maison-clare',
    title: 'Maison Clare',
    category: 'Hospitality',
    type: 'Boutique hotel, 24 keys',
    year: 'Sample',
    sample: true,
    area: '1,800 m²',
    scope: 'Lobby, lounge, restaurant and guest rooms',
    conceptSlug: 'salon-particulier',
    rooms: ['lobby', 'dining', 'bath'],
    brief: 'A hotel that feels like a private house, with terrazzo, velvet and soft brass throughout.',
  },
  {
    slug: 'olive-court',
    title: 'Olive Court Kitchen',
    category: 'Residential',
    type: 'Kitchen and dining renovation',
    year: 'Sample',
    sample: true,
    area: '85 m²',
    scope: 'Renovation, kitchen design, lighting',
    conceptSlug: 'riviera-limestone',
    rooms: ['kitchen', 'dining', 'living'],
    brief: 'A dark, divided ground floor opened into one sunlit kitchen around a travertine island.',
  },
  {
    slug: 'harlow-suite',
    title: 'The Harlow Suite',
    category: 'Residential',
    type: 'Principal suite',
    year: 'Sample',
    sample: true,
    area: '70 m²',
    scope: 'Bedroom, dressing room and bathroom',
    conceptSlug: 'atelier-japandi',
    rooms: ['bedroom', 'bath', 'vignette'],
    brief: 'A restful suite of ash, linen and stone, with every object given space.',
  },
  {
    slug: 'nocturne-lounge',
    title: 'Nocturne Lounge',
    category: 'Hospitality',
    type: 'Members’ lounge',
    year: 'Sample',
    sample: true,
    area: '240 m²',
    scope: 'Concept, lighting, bespoke furniture',
    conceptSlug: 'bronze-nocturne',
    rooms: ['living', 'lobby', 'vignette'],
    brief: 'A low-lit evening lounge of smoked oak, velvet and bronze.',
  },
]
