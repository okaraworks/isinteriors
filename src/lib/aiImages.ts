/**
 * AI mood-board images. The browser never talks to OpenAI directly: it calls a
 * small Cloudflare Worker (workers/mood-images) that holds the API key and
 * enforces daily limits. Without VITE_AI_IMAGE_URL the mood board falls back to
 * copy-ready prompts for ChatGPT.
 */
import { firebaseEnabled, getDb } from './firebase'
import { safeStorage } from './storage'

const endpoint = (import.meta.env.VITE_AI_IMAGE_URL ?? '').trim().replace(/\/+$/, '')
export const aiImagesEnabled = Boolean(endpoint)

export interface AiMoodImage {
  id: string
  kind: 'ai'
  label: string
  prompt: string
  src: string
  createdAt: number
}

export const AI_KEY = 'isoe:moodboard:ai'
/** Keep the newest few on the device; each is ~60–120 KB as a JPEG data URL. */
export const AI_KEEP = 8

export const loadAiImages = () => safeStorage.get<AiMoodImage[]>(AI_KEY, [])
export function saveAiImages(list: AiMoodImage[]) {
  let keep = list.slice(0, AI_KEEP)
  // If storage is full, drop the oldest until it fits.
  while (keep.length) {
    try {
      window.localStorage.setItem(AI_KEY, JSON.stringify(keep))
      return keep
    } catch {
      keep = keep.slice(0, -1)
    }
  }
  return keep
}

/** The full text a visitor can paste into ChatGPT (used when the in-site generator is off). */
export function chatGptPrompt(prompt: string, palette: string[]) {
  return (
    `Create a realistic editorial interior design photograph: ${prompt.trim() || 'a calm, warm living room'}.` +
    (palette.length ? ` Use this colour and material palette: ${palette.join(', ')}.` : '') +
    ' Natural daylight, real materials and textures, no people, no text. Square format.'
  )
}
export const chatGptUrl = (text: string) => `https://chatgpt.com/?q=${encodeURIComponent(text)}`

const RATE = 'isoe:ai-times'
/** Soft device-side throttle (3 per 10 minutes). The worker enforces the real daily caps. */
function throttle() {
  const now = Date.now()
  const times = safeStorage.get<number[]>(RATE, []).filter((t) => now - t < 10 * 60_000)
  if (times.length >= 3) throw new Error('You have made a few images in a row. Please wait a few minutes before the next one.')
  safeStorage.set(RATE, [...times, now])
}

/** Shrink to ≤768 px JPEG so it fits on the device and in Firestore. */
async function shrink(dataUrl: string, maxDim = 768, quality = 0.8) {
  const img = new Image()
  img.src = dataUrl
  await img.decode()
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * scale)
  canvas.height = Math.round(img.height * scale)
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
  return { src: canvas.toDataURL('image/jpeg', quality), width: canvas.width, height: canvas.height }
}

const randomId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

/**
 * Generate one image, save a copy for the studio (Firestore `moodImages`, admin-read only)
 * and return it as a mood-board item. Throws an Error with a friendly message.
 */
export async function generateMoodImage(prompt: string, palette: string[]): Promise<AiMoodImage & { remaining?: number }> {
  if (!aiImagesEnabled) throw new Error('Image generation is not switched on yet.')
  throttle()
  let res: Response
  try {
    res = await fetch(`${endpoint}/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, palette }),
    })
  } catch {
    throw new Error('Could not reach the image service. Check your connection and try again.')
  }
  const body = (await res.json().catch(() => ({}))) as { image?: string; error?: string; remaining?: number }
  if (!res.ok || !body.image) throw new Error(body.error || 'The image could not be made right now. Please try again.')

  const small = await shrink(body.image)
  let id = `ai-${randomId()}`
  if (firebaseEnabled) {
    try {
      const db = await getDb()
      const { addDoc, collection, serverTimestamp } = await import('firebase/firestore')
      const ref = await addDoc(collection(db, 'moodImages'), {
        prompt: prompt.slice(0, 300),
        palette: palette.slice(0, 8),
        data: small.src,
        width: small.width,
        height: small.height,
        createdAt: serverTimestamp(),
      })
      id = `ai-${ref.id}`
    } catch {
      /* The visitor still gets their image; the studio copy is best-effort. */
    }
  }
  const label = prompt.length > 32 ? `${prompt.slice(0, 30).trim()}…` : prompt
  return { id, kind: 'ai', label, prompt, src: small.src, createdAt: Date.now(), remaining: body.remaining }
}
