import {
  Armchair,
  BedDouble,
  Briefcase,
  Building,
  Building2,
  CookingPot,
  Hammer,
  Home,
  Hotel,
  Paintbrush,
  Shapes,
  Store,
  Tv,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react'

export const propertyOptions: { id: string; label: string; icon: LucideIcon; budgetType: string }[] = [
  { id: 'Apartment', label: 'Apartment', icon: Building2, budgetType: 'residential' },
  { id: 'House / Villa', label: 'House / Villa', icon: Home, budgetType: 'residential' },
  { id: 'Penthouse', label: 'Penthouse', icon: Building, budgetType: 'residential' },
  { id: 'Office', label: 'Office', icon: Briefcase, budgetType: 'commercial' },
  { id: 'Retail / Showroom', label: 'Shop / Showroom', icon: Store, budgetType: 'commercial' },
  { id: 'Hotel', label: 'Hotel', icon: Hotel, budgetType: 'hospitality' },
  { id: 'Restaurant / Bar', label: 'Restaurant / Bar', icon: UtensilsCrossed, budgetType: 'hospitality' },
  { id: 'Other', label: 'Something else', icon: Shapes, budgetType: 'residential' },
]

/** Rooms, illustrated with small crops of the studio's own work (public/booking). */
export const roomOptions: { id: string; label: string; img: string; icon: LucideIcon }[] = [
  { id: 'living', label: 'Living & dining', img: '/booking/living-360.webp', icon: Armchair },
  { id: 'bedroom', label: 'Bedroom', img: '/booking/bedroom-360.webp', icon: BedDouble },
  { id: 'kitchen', label: 'Kitchen', img: '/booking/kitchen-360.webp', icon: CookingPot },
  { id: 'media', label: 'TV & media wall', img: '/booking/media-360.webp', icon: Tv },
  { id: 'office', label: 'Office & lounge', img: '/booking/office-360.webp', icon: Briefcase },
  { id: 'renovation', label: 'Whole space renovation', img: '/booking/renovation-360.webp', icon: Hammer },
]

export const scopeOptions: { id: string; label: string; note: string; icon: LucideIcon }[] = [
  { id: 'styling', label: 'Furnish & style', note: 'Furniture, lighting, art', icon: Armchair },
  { id: 'refresh', label: 'Refresh', note: 'Paint, lighting, joinery', icon: Paintbrush },
  { id: 'renovation', label: 'Full renovation', note: 'New layout and finishes', icon: Hammer },
]

export const areaPresets = [
  { label: 'One room', sqm: 25 },
  { label: 'Apartment', sqm: 90 },
  { label: 'House', sqm: 200 },
  { label: 'Office / venue', sqm: 350 },
]
