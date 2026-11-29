import { integrations } from '../config/integrations'

const cfg = () => integrations.cloudinary

/** Optimised delivery URL for an image already in Cloudinary (auto format + quality). */
export function cloudinaryUrl(publicId: string, width: number) {
  const c = cfg()
  if (!c) return null
  return `https://res.cloudinary.com/${c.cloudName}/image/upload/f_auto,q_auto,c_limit,w_${width}/${publicId}`
}

/** src + srcSet for responsive project imagery stored in Cloudinary. */
export function cloudinaryImage(publicId: string, widths = [640, 1024, 1600, 2400]) {
  if (!cfg()) return null
  return {
    src: cloudinaryUrl(publicId, 1600)!,
    srcSet: widths.map((w) => `${cloudinaryUrl(publicId, w)} ${w}w`).join(', '),
  }
}

export const cloudinaryUploadsEnabled = () => Boolean(cfg()?.uploadPreset)

/**
 * Upload an inquiry photo with an UNSIGNED preset. Configure the preset in
 * Cloudinary to: folder "inquiries", allowed formats jpg/png/webp, max file
 * size 10 MB, and strip metadata (incoming transformation), so it cannot be
 * abused as general-purpose hosting.
 */
export async function uploadToCloudinary(file: File | string, inquiryRef: string): Promise<string> {
  const c = cfg()
  if (!c?.uploadPreset) throw new Error('Cloudinary uploads are not configured')
  const body = new FormData()
  body.append('file', file)
  body.append('upload_preset', c.uploadPreset)
  body.append('tags', `inquiry,${inquiryRef}`)
  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(c.cloudName)}/image/upload`, { method: 'POST', body })
  if (!res.ok) throw new Error(`Photo upload failed (${res.status})`)
  const json = (await res.json()) as { secure_url?: string }
  if (!json.secure_url?.startsWith('https://res.cloudinary.com/')) throw new Error('Unexpected upload response')
  return json.secure_url
}

const MAX_IMAGE = 20 * 1024 * 1024
const MAX_VIDEO = 100 * 1024 * 1024

/**
 * Uploads a project photo or video from the studio admin with the same
 * unsigned preset (allow jpg, png, webp, mp4, mov, webm in the preset).
 * Returns the delivery URL and media type.
 */
export async function uploadMedia(file: File, onProgress?: (pct: number) => void): Promise<{ url: string; type: 'image' | 'video' }> {
  const c = cfg()
  if (!c?.uploadPreset) throw new Error('Add the Cloudinary upload preset to switch uploads on.')
  const isVideo = file.type.startsWith('video/')
  if (!isVideo && !file.type.startsWith('image/')) throw new Error('Choose a photo or a video file.')
  if (file.size > (isVideo ? MAX_VIDEO : MAX_IMAGE)) throw new Error(isVideo ? 'Videos must be under 100 MB (Cloudinary free plan).' : 'Photos must be under 20 MB.')
  const body = new FormData()
  body.append('file', file)
  body.append('upload_preset', c.uploadPreset)
  body.append('tags', 'project')
  const url = `https://api.cloudinary.com/v1_1/${encodeURIComponent(c.cloudName)}/${isVideo ? 'video' : 'image'}/upload`
  const json = await new Promise<{ secure_url?: string; resource_type?: string; error?: { message?: string } }>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', url)
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100))
    xhr.onload = () => {
      try {
        const j = JSON.parse(xhr.responseText)
        if (xhr.status >= 200 && xhr.status < 300) resolve(j)
        else reject(new Error(j?.error?.message ? `Upload refused: ${j.error.message}` : `Upload failed (${xhr.status})`))
      } catch {
        reject(new Error(`Upload failed (${xhr.status})`))
      }
    }
    xhr.onerror = () => reject(new Error('Upload failed. Check your connection.'))
    xhr.send(body)
  })
  if (!json.secure_url?.startsWith('https://res.cloudinary.com/')) throw new Error('Unexpected upload response')
  return { url: json.secure_url, type: json.resource_type === 'video' ? 'video' : 'image' }
}
