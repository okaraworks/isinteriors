import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { Download, Link2, Loader2, Share2 } from 'lucide-react'
import { site } from '../../config/site'
import { buildProfilePdf, profileUrl, saveFile, shareTargets } from '../../lib/profilePdf'
import { copyText } from '../../lib/studioData'

const SHARE_TEXT = `${site.name} company profile: our services, approach and selected projects.`
const btn = 'inline-flex items-center gap-2 px-5 py-3 text-[0.75rem] font-semibold uppercase tracking-[0.18em] transition disabled:opacity-60'

/** Copy-link button plus one-tap links into WhatsApp, email and the main social apps. */
export function ShareLinks({ className = '' }: { className?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <ul className={`flex flex-wrap gap-2 ${className}`}>
      {shareTargets(SHARE_TEXT).map((t) => (
        <li key={t.id}>
          <a href={t.href} target={t.id === 'email' ? undefined : '_blank'} rel="noopener noreferrer" className="inline-block border border-line bg-white px-3.5 py-2 text-xs font-semibold tracking-wide hover:border-espresso">
            {t.label}
          </a>
        </li>
      ))}
      <li>
        <button
          type="button"
          onClick={async () => {
            await copyText(profileUrl('link'))
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
          }}
          className="inline-flex items-center gap-1.5 border border-line bg-white px-3.5 py-2 text-xs font-semibold tracking-wide hover:border-espresso"
        >
          <Link2 className="h-3.5 w-3.5" aria-hidden />
          {copied ? 'Link copied' : 'Copy link'}
        </button>
      </li>
    </ul>
  )
}

/**
 * Download the profile as a real PDF, or share it (the PDF file itself on phones that allow it,
 * otherwise the link). Nothing happens until someone taps a button, except when the page was opened
 * with ?download=1, which is the "download link" the studio can send.
 */
export function ProfileShare({ docRef, contentKey, autoDownload }: { docRef: RefObject<HTMLElement | null>; contentKey: unknown; autoDownload?: boolean }) {
  const cache = useRef<{ key: unknown; file: Promise<File> } | null>(null)
  const [busy, setBusy] = useState<'download' | 'share' | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  const getFile = useCallback(() => {
    if (!docRef.current) return Promise.reject(new Error('Profile not ready'))
    if (cache.current?.key !== contentKey) {
      const file = buildProfilePdf(docRef.current)
      cache.current = { key: contentKey, file }
      file.catch(() => (cache.current = null))
    }
    return cache.current!.file
  }, [docRef, contentKey])

  // Start building quietly as soon as someone reaches for the buttons, so Share opens instantly.
  const warm = () => void getFile().catch(() => {})

  const download = useCallback(async () => {
    setBusy('download')
    setMsg(null)
    try {
      saveFile(await getFile())
      setMsg('PDF downloaded.')
    } catch {
      setMsg('Couldn’t make the PDF here. Use Print and choose “Save as PDF”.')
    } finally {
      setBusy(null)
    }
  }, [getFile])

  const share = async () => {
    setMsg(null)
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
    if (!nav.share) {
      setMsg('Pick an app below to share the link.')
      return
    }
    setBusy('share')
    try {
      let file: File | null = null
      try {
        file = await getFile()
      } catch {
        file = null
      }
      const withFile = file && nav.canShare?.({ files: [file] })
      await nav.share(withFile ? { files: [file!], title: `${site.name} company profile`, text: `${SHARE_TEXT} ${profileUrl('share')}` } : { title: `${site.name} company profile`, text: SHARE_TEXT, url: profileUrl('share') })
    } catch (e) {
      const name = (e as DOMException)?.name
      // Some phones only allow sharing straight after a tap; the PDF is ready now, so a second tap works.
      if (name === 'NotAllowedError') setMsg('The PDF is ready. Tap Share again.')
      else if (name !== 'AbortError') setMsg('Sharing isn’t available here. Pick an app below.')
    } finally {
      setBusy(null)
    }
  }

  const started = useRef(false)
  useEffect(() => {
    if (!autoDownload || started.current) return
    started.current = true
    // Let fonts and photos settle first.
    const t = setTimeout(download, 1200)
    return () => clearTimeout(t)
  }, [autoDownload, download])

  return (
    <div className="flex flex-col items-start gap-3" onPointerEnter={warm} onTouchStart={warm} onFocus={warm}>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={download} disabled={!!busy} className={`${btn} bg-espresso text-ivory`}>
          {busy === 'download' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Download className="h-4 w-4" aria-hidden />}
          {busy === 'download' ? 'Preparing PDF…' : 'Download PDF'}
        </button>
        <button type="button" onClick={share} disabled={!!busy} className={`${btn} border border-espresso text-espresso`}>
          {busy === 'share' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Share2 className="h-4 w-4" aria-hidden />}
          Share
        </button>
        <button type="button" onClick={() => window.print()} className={`${btn} hidden text-ink-soft underline-offset-4 hover:underline sm:inline-flex`}>
          Print
        </button>
      </div>
      <ShareLinks />
      <p role="status" aria-live="polite" className="min-h-[1.25rem] text-xs text-ink-soft">
        {msg}
      </p>
    </div>
  )
}
