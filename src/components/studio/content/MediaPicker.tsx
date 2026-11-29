import { useId, useRef, useState } from 'react'
import type { Media } from '../../../content/types'
import { cloudinaryUploadsEnabled, uploadMedia } from '../../../lib/cloudinary'
import { isAllowedMediaUrl } from '../../../lib/media'
import { MediaView } from '../../ui/MediaView'
import { smallBtn } from './fields'

/** Upload a photo/video to Cloudinary, or paste a Cloudinary URL. */
export function MediaAdder({ onAdd, label = 'Add photo or video' }: { onAdd: (m: Media) => void; label?: string }) {
  const input = useRef<HTMLInputElement>(null)
  const urlId = useId()
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [url, setUrl] = useState('')
  const uploads = cloudinaryUploadsEnabled()

  const pick = async (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return
    setError(null)
    setProgress(0)
    try {
      onAdd(await uploadMedia(file, setProgress))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed.')
    } finally {
      setProgress(null)
      if (input.current) input.current.value = ''
    }
  }

  const addUrl = () => {
    const u = url.trim()
    if (!isAllowedMediaUrl(u)) {
      setError('Paste a link that starts with https://res.cloudinary.com/')
      return
    }
    setError(null)
    onAdd({ url: u, type: /\/video\/upload\//.test(u) ? 'video' : 'image' })
    setUrl('')
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm" className="sr-only" onChange={(e) => void pick(e.target.files)} disabled={!uploads || progress !== null} />
        <button type="button" className={smallBtn} onClick={() => input.current?.click()} disabled={!uploads || progress !== null}>
          {progress !== null ? `Uploading ${progress}%` : `Upload: ${label}`}
        </button>
        <label htmlFor={urlId} className="sr-only">
          Cloudinary link
        </label>
        <input id={urlId} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="…or paste a Cloudinary link" className="field-input !mt-0 max-w-xs !py-1.5 text-sm" />
        <button type="button" className={smallBtn} onClick={addUrl} disabled={!url.trim()}>
          Add link
        </button>
      </div>
      {!uploads && <p className="text-xs text-ink-soft">Direct upload switches on once the Cloudinary upload preset is added (see the setup list). Until then, upload in Cloudinary and paste the link.</p>}
      {error && (
        <p role="alert" className="text-xs text-[#9a3b2e]">
          {error}
        </p>
      )}
    </div>
  )
}

export function MediaThumb({ media, onRemove, onMove, label }: { media: Media; onRemove: () => void; onMove?: (d: -1 | 1) => void; label: string }) {
  return (
    <figure className="w-40 shrink-0">
      <div className="relative aspect-[4/3] overflow-hidden bg-beige">
        <MediaView media={media} alt={label} sizes="160px" />
        {media.type === 'video' && <span className="absolute left-1.5 top-1.5 bg-ivory/90 px-1.5 py-0.5 text-[0.75rem] font-semibold uppercase tracking-[0.15em]">Video</span>}
      </div>
      <figcaption className="mt-2 flex gap-1.5">
        {onMove && (
          <>
            <button type="button" className={smallBtn} onClick={() => onMove(-1)} aria-label={`Move ${label} earlier`}>
              ←
            </button>
            <button type="button" className={smallBtn} onClick={() => onMove(1)} aria-label={`Move ${label} later`}>
              →
            </button>
          </>
        )}
        <button type="button" className={smallBtn} onClick={onRemove} aria-label={`Remove ${label}`}>
          Remove
        </button>
      </figcaption>
    </figure>
  )
}
