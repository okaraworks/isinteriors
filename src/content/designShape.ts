import type { FloorKind, OpeningKind, RoomKind, ScenePalette } from '../components/art/RoomScene'
import type { MaterialTexture } from '../components/art/MaterialSwatch'
import type { DesignConcept, Material, Swatch } from '../data/concepts'
import { isAllowedMediaUrl } from '../lib/media'
import { darken, lighten, mix } from '../lib/color'
import type { Media } from './types'

/** Choices offered in the studio editor; also what the site accepts from Firestore. */
export const ROOMS: { id: RoomKind; label: string }[] = [
  { id: 'living', label: 'Living room' },
  { id: 'bedroom', label: 'Bedroom' },
  { id: 'kitchen', label: 'Kitchen' },
  { id: 'dining', label: 'Dining room' },
  { id: 'lobby', label: 'Reception' },
  { id: 'office', label: 'Workspace' },
  { id: 'bath', label: 'Bathroom' },
  { id: 'vignette', label: 'Detail' },
]
export const TEXTURES: { id: MaterialTexture; label: string }[] = [
  { id: 'wood', label: 'Wood' },
  { id: 'stone', label: 'Stone' },
  { id: 'marble', label: 'Marble' },
  { id: 'plaster', label: 'Plaster / paint' },
  { id: 'weave', label: 'Fabric' },
  { id: 'boucle', label: 'Bouclé' },
  { id: 'leather', label: 'Leather' },
  { id: 'metal', label: 'Metal' },
  { id: 'terrazzo', label: 'Terrazzo / tile' },
  { id: 'cane', label: 'Cane / rattan' },
]
export const FLOORS: { id: FloorKind | ''; label: string }[] = [
  { id: '', label: 'Matches the room' },
  { id: 'oak', label: 'Timber' },
  { id: 'stone', label: 'Stone' },
  { id: 'concrete', label: 'Concrete' },
  { id: 'terrazzo', label: 'Terrazzo' },
]
export const OPENINGS: { id: OpeningKind | ''; label: string }[] = [
  { id: '', label: 'Matches the room' },
  { id: 'arch', label: 'Arches' },
  { id: 'window', label: 'Classic windows' },
  { id: 'grid', label: 'Steel grid glazing' },
  { id: 'slats', label: 'Timber slats' },
]
export const roomName = (r: RoomKind) => ROOMS.find((x) => x.id === r)?.label ?? 'Room'

const HEX = /^#[0-9a-f]{6}$/i
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const strList = (v: unknown, maxItems: number, maxLen: number) => (Array.isArray(v) ? v.map((x) => str(x, maxLen)).filter(Boolean).slice(0, maxItems) : [])
const hex = (v: unknown, fallback: string) => (typeof v === 'string' && HEX.test(v.trim()) ? v.trim().toUpperCase() : fallback)

function media(v: unknown): Media | undefined {
  const m = v as Partial<Media> | null | undefined
  if (!m || typeof m.url !== 'string' || !isAllowedMediaUrl(m.url)) return undefined
  return { url: m.url, type: m.type === 'video' ? 'video' : 'image', ...(m.alt ? { alt: str(m.alt, 160) } : {}), ...(typeof m.srcSet === 'string' ? { srcSet: m.srcSet } : {}) }
}

/** Light-to-dark palette → colours for the illustrated rooms, so a new design gets matching artwork. */
export function sceneFromPalette(palette: Swatch[]): ScenePalette {
  const lum = (h: string) => {
    const n = parseInt(h.slice(1), 16)
    return 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)
  }
  const sat = (h: string) => {
    const n = parseInt(h.slice(1), 16)
    const c = [n >> 16, (n >> 8) & 255, n & 255]
    return Math.max(...c) - Math.min(...c)
  }
  const cols = palette.map((s) => s.hex).filter((h) => HEX.test(h))
  const sorted = (cols.length ? cols : ['#EFE8DD', '#D2BA9C', '#A78B70', '#45382F']).slice().sort((a, b) => lum(b) - lum(a))
  const at = (t: number) => sorted[Math.min(sorted.length - 1, Math.round(t * (sorted.length - 1)))]
  const lightest = sorted[0]
  const darkest = sorted[sorted.length - 1]
  const accent = sorted.slice(1, -1).sort((a, b) => sat(b) - sat(a))[0] ?? at(0.5)
  return {
    wall: lightest,
    stone: mix(lightest, at(0.35), 0.5),
    fabric: at(0.25),
    floor: at(0.45),
    wood: at(0.7),
    accent,
    dark: lum(darkest) > 90 ? darken(darkest, 0.45) : darkest,
    sky: lighten(mix(lightest, '#B8C6C9', 0.6), 0.05),
    plant: mix('#6E765A', accent, 0.15),
  }
}

/** Two-digit collection numbers follow the order on the site. */
export const numberFor = (i: number) => String(i + 1).padStart(2, '0')

/** Cleans one design saved by the studio; returns null if it can't be shown. */
export function sanitizeDesign(raw: unknown): DesignConcept | null {
  const d = raw as Partial<DesignConcept> | null
  if (!d || typeof d !== 'object') return null
  const slug = str(d.slug, 70)
  const name = str(d.name, 80)
  if (!/^[a-z0-9-]+$/.test(slug) || !name) return null
  const palette: Swatch[] = (Array.isArray(d.palette) ? d.palette : [])
    .filter((s) => s && HEX.test(String(s.hex ?? '').trim()))
    .slice(0, 8)
    .map((s) => ({ name: str(s.name, 40) || String(s.hex).toUpperCase(), hex: hex(s.hex, '#E9DFD1') }))
  const textures = new Set(TEXTURES.map((t) => t.id))
  const materials: Material[] = (Array.isArray(d.materials) ? d.materials : [])
    .filter((m) => m && str(m.name, 60))
    .slice(0, 10)
    .map((m) => ({ name: str(m.name, 60), finish: str(m.finish, 60), texture: textures.has(m.texture) ? m.texture : 'plaster', color: hex(m.color, palette[0]?.hex ?? '#E9DFD1'), use: str(m.use, 80) }))
  const roomIds = new Set(ROOMS.map((r) => r.id))
  const picked = (Array.isArray(d.rooms) ? d.rooms : []).filter((r): r is RoomKind => roomIds.has(r))
  // The design page shows four rooms; fill any gaps so it always has them.
  const rooms = [...new Set([...picked, 'living', 'bedroom', 'dining', 'vignette'] as RoomKind[])].slice(0, Math.max(4, picked.length))
  const s = d.scene as Partial<ScenePalette> | undefined
  const auto = sceneFromPalette(palette)
  const scene = Object.fromEntries(Object.entries(auto).map(([k, v]) => [k, hex(s?.[k as keyof ScenePalette], v)])) as unknown as ScenePalette
  const floor = FLOORS.some((f) => f.id && f.id === d.floor) ? d.floor : undefined
  const opening = OPENINGS.some((o) => o.id && o.id === d.opening) ? d.opening : undefined
  const gallery = (Array.isArray(d.gallery) ? d.gallery : []).map(media).filter((m): m is Media => !!m).slice(0, 24)
  const cover = media(d.cover)
  return {
    slug,
    number: str(d.number, 4),
    name,
    style: str(d.style, 60),
    tagline: str(d.tagline, 160),
    summary: str(d.summary, 400),
    description: strList(d.description, 6, 1500),
    mood: strList(d.mood, 8, 30),
    palette,
    materials,
    keyPieces: strList(d.keyPieces, 8, 80),
    suitedTo: strList(d.suitedTo, 8, 40),
    scene,
    rooms,
    ...(floor ? { floor } : {}),
    ...(opening ? { opening } : {}),
    seed: typeof d.seed === 'number' && Number.isFinite(d.seed) ? Math.floor(d.seed) : 11,
    ...(cover ? { cover } : {}),
    ...(gallery.length ? { gallery } : {}),
    ...(d.hidden === true ? { hidden: true } : {}),
  }
}

/** All saved designs, cleaned, unique by slug, numbered in site order (hidden ones don't take a number). */
export function sanitizeDesigns(items: unknown[]): DesignConcept[] {
  const seen = new Set<string>()
  const out: DesignConcept[] = []
  for (const raw of items) {
    const d = sanitizeDesign(raw)
    if (!d || seen.has(d.slug)) continue
    seen.add(d.slug)
    out.push(d)
  }
  let n = 0
  return out.map((d) => (d.hidden ? d : { ...d, number: numberFor(n++) }))
}
