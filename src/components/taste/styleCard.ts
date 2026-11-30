import { site } from '../../config/site'
import type { Taste } from '../../lib/taste'
import { tasteMix } from '../../lib/taste'
import { isDark } from '../../lib/color'

const W = 1080
const H = 1350
const IVORY = '#F8F6F1'
const ESPRESSO = '#45382F'
const SOFT = 'rgba(69,56,47,0.72)'

export const styleCardUrl = (slug?: string) => `${site.url}/${slug ? `designs/${slug}` : ''}?utm_source=style-card&utm_medium=share`

/**
 * Draws the visitor's style result as a 1080×1350 image (the size Instagram and
 * WhatsApp status like) entirely in the browser: their top style, its palette,
 * their style mix and the colours they loved. Returns null if canvas isn't available.
 */
export async function drawStyleCard(t: Taste): Promise<File | null> {
  const mix = tasteMix(t, 3)
  const top = mix[0]
  if (!top) return null
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  try {
    await Promise.all([document.fonts?.load('400 120px "Cormorant Garamond"'), document.fonts?.load('italic 400 80px "Cormorant Garamond"'), document.fonts?.load('600 28px Manrope')])
  } catch {
    /* fall back to system fonts */
  }
  const serif = (size: number, italic = false) => `${italic ? 'italic ' : ''}400 ${size}px "Cormorant Garamond", Georgia, serif`
  const sans = (size: number, weight = 600) => `${weight} ${size}px Manrope, system-ui, sans-serif`
  const c = top.concept

  ctx.fillStyle = IVORY
  ctx.fillRect(0, 0, W, H)

  // Palette band across the top.
  const bandH = 340
  const sw = W / c.palette.length
  c.palette.forEach((p, i) => {
    ctx.fillStyle = p.hex
    ctx.fillRect(Math.floor(i * sw), 0, Math.ceil(sw), bandH)
    ctx.save()
    ctx.translate(i * sw + 34, bandH - 34)
    ctx.rotate(-Math.PI / 2)
    ctx.fillStyle = isDark(p.hex) ? 'rgba(248,246,241,0.85)' : 'rgba(69,56,47,0.75)'
    ctx.font = sans(22, 600)
    ctx.fillText(p.name.toUpperCase(), 0, 0)
    ctx.restore()
  })

  const x = 90
  ctx.fillStyle = SOFT
  ctx.font = sans(26)
  ctx.letterSpacing = '6px'
  ctx.fillText('MY INTERIOR STYLE', x, bandH + 110)
  ctx.letterSpacing = '0px'

  ctx.fillStyle = ESPRESSO
  ctx.font = serif(150)
  ctx.fillText(`${top.pct}%`, x, bandH + 265)
  ctx.font = serif(84, true)
  wrap(ctx, c.style, x, bandH + 370, W - x * 2, 88)

  ctx.fillStyle = SOFT
  ctx.font = sans(30, 500)
  ctx.fillText(`Closest collection: ${c.name}`, x, bandH + 470)

  // Mix bar.
  const barY = bandH + 530
  const barW = W - x * 2
  let bx = x
  ctx.save()
  roundRect(ctx, x, barY, barW, 22, 11)
  ctx.clip()
  ctx.fillStyle = 'rgba(69,56,47,0.1)'
  ctx.fillRect(x, barY, barW, 22)
  mix.forEach((m) => {
    ctx.fillStyle = m.concept.scene.accent
    const w = (m.pct / 100) * barW
    ctx.fillRect(bx, barY, w, 22)
    bx += w
  })
  ctx.restore()
  ctx.font = sans(26, 500)
  let lx = x
  let ly = barY + 66
  mix.forEach((m) => {
    const label = `${m.pct}% ${m.concept.style}`
    const w = ctx.measureText(label).width + 28
    // Start a new line when the next label wouldn't fit.
    if (lx > x && lx + w > W - x) {
      lx = x
      ly += 44
    }
    ctx.fillStyle = m.concept.scene.accent
    ctx.beginPath()
    ctx.arc(lx + 9, ly, 9, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = ESPRESSO
    ctx.fillText(label, lx + 28, ly + 9)
    lx += w + 36
  })

  // Colours and materials they loved.
  const picks = t.picks.slice(0, 8)
  if (picks.length) {
    ctx.fillStyle = SOFT
    ctx.font = sans(22)
    ctx.letterSpacing = '4px'
    ctx.fillText('LOVED', x, ly + 94)
    ctx.letterSpacing = '0px'
    picks.forEach((p, i) => {
      ctx.fillStyle = p.hex
      ctx.beginPath()
      ctx.arc(x + 34 + i * 82, ly + 150, 30, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(69,56,47,0.18)'
      ctx.lineWidth = 2
      ctx.stroke()
    })
  }

  ctx.fillStyle = ESPRESSO
  ctx.fillRect(0, H - 110, W, 110)
  ctx.fillStyle = IVORY
  ctx.font = serif(40)
  ctx.fillText(site.name, x, H - 42)
  ctx.font = sans(24, 500)
  ctx.textAlign = 'right'
  ctx.fillText(`Find yours · ${site.url.replace(/^https:\/\//, '')}`, W - x, H - 46)
  ctx.textAlign = 'left'

  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'))
  return blob ? new File([blob], 'my-interior-style.png', { type: 'image/png' }) : null
}

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, lh: number) {
  const words = text.split(' ')
  let line = ''
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width > max && line) {
      ctx.fillText(line, x, y)
      line = w
      y += lh
    } else line = test
  }
  ctx.fillText(line, x, y)
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Share the card as an image where the phone allows it; otherwise download it. */
export async function shareStyleCard(file: File, slug: string, styleName: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
  const text = `My interior style is ${styleName}. Find yours with ${site.name}:`
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: 'My interior style', text: `${text} ${styleCardUrl(slug)}` })
      return 'shared'
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return 'cancelled'
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
  return 'downloaded'
}
