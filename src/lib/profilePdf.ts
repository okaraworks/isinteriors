import { site } from '../config/site'

/** Width the profile is laid out at for the PDF: close to A4 at screen size, so text stays readable. */
const PAGE_PX = 820

export const PROFILE_FILENAME = 'ISOE-Interiors-Company-Profile.pdf'
export const profileUrl = (source?: string) => `${site.url}/company-profile${source ? `?utm_source=${encodeURIComponent(source)}&utm_medium=profile` : ''}`

/**
 * Turns the company profile on screen into a real A4 PDF, one section per page.
 * Runs in the browser (free, no server): the two libraries load only when someone asks for the PDF.
 */
export async function buildProfilePdf(root: HTMLElement): Promise<File> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas-pro'), import('jspdf')])
  await document.fonts?.ready
  const pages = Array.from(root.querySelectorAll<HTMLElement>('.profile-page'))
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true })
  const W = 210
  const H = 297
  const M = 12
  const host = site.url.replace(/^https:\/\//, '')

  for (const [i, el] of pages.entries()) {
    const canvas = await html2canvas(el, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      // Lay the profile out at desktop width so the PDF looks the same from a phone.
      windowWidth: 1200,
      width: PAGE_PX,
      onclone: (doc, clone) => {
        clone.style.margin = '0'
        clone.style.border = '0'
        clone.style.boxShadow = 'none'
        clone.style.background = '#ffffff'
        clone.style.width = `${PAGE_PX}px`
        // The cover fills its page; the other sections take the height they need.
        clone.style.minHeight = i === 0 ? `${Math.round(PAGE_PX * ((H - M * 2 - 8) / (W - M * 2)))}px` : '0'
        // Videos can't be drawn: show their poster frame instead.
        clone.querySelectorAll('video').forEach((v) => {
          const img = doc.createElement('img')
          img.src = v.poster
          img.className = v.className
          v.replaceWith(img)
        })
        clone.querySelectorAll('img').forEach((im) => im.setAttribute('loading', 'eager'))
      },
    })
    if (i > 0) pdf.addPage()
    const maxW = W - M * 2
    const maxH = H - M * 2 - 8
    const ratio = canvas.height / canvas.width
    const w = Math.min(maxW, maxH / ratio)
    const h = w * ratio
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.86), 'JPEG', (W - w) / 2, M, w, h, undefined, 'FAST')
    pdf.setFontSize(8)
    pdf.setTextColor(120, 108, 98)
    pdf.textWithLink(`${site.name} · ${host}`, M, H - M + 2, { url: site.url })
    pdf.text(`${i + 1} / ${pages.length}`, W - M, H - M + 2, { align: 'right' })
  }

  pdf.setProperties({ title: `${site.name} company profile`, author: site.name, subject: 'Company profile' })
  return new File([pdf.output('blob')], PROFILE_FILENAME, { type: 'application/pdf' })
}

export function saveFile(file: File) {
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

/** Links that open each app's share screen with the profile link filled in. */
export function shareTargets(text: string) {
  const link = (s: string) => encodeURIComponent(profileUrl(s))
  const t = encodeURIComponent(text)
  return [
    { id: 'whatsapp', label: 'WhatsApp', href: `https://wa.me/?text=${t}%20${link('whatsapp')}` },
    { id: 'email', label: 'Email', href: `mailto:?subject=${encodeURIComponent(`${site.name} company profile`)}&body=${t}%0A%0A${link('email')}` },
    { id: 'facebook', label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${link('facebook')}` },
    { id: 'linkedin', label: 'LinkedIn', href: `https://www.linkedin.com/sharing/share-offsite/?url=${link('linkedin')}` },
    { id: 'x', label: 'X', href: `https://x.com/intent/post?text=${t}&url=${link('x')}` },
    { id: 'telegram', label: 'Telegram', href: `https://t.me/share/url?url=${link('telegram')}&text=${t}` },
    { id: 'pinterest', label: 'Pinterest', href: `https://pinterest.com/pin/create/button/?url=${link('pinterest')}&description=${t}` },
  ]
}
