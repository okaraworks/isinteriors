import type { Media } from '../content/types'

const CLD = /^https:\/\/res\.cloudinary\.com\/[^/]+\/(image|video)\/upload\//

/** Only Cloudinary (and same-site) media are allowed by the site's Content-Security-Policy. */
export const isAllowedMediaUrl = (url: string) => CLD.test(url) || url.startsWith('/')

/** Inserts Cloudinary delivery transformations (auto format/quality, width). */
export function cldTransform(url: string, t: string) {
  return CLD.test(url) ? url.replace(/\/upload\//, `/upload/${t}/`) : url
}

/** Responsive src/srcSet for an image; videos get a poster frame. */
export function mediaImage(m: Media, widths = [640, 1024, 1600, 2400]) {
  if (m.type === 'video') {
    const poster = CLD.test(m.url) ? cldTransform(m.url, 'so_0,f_jpg,q_auto,w_1600').replace(/\.[a-z0-9]+$/i, '.jpg') : undefined
    return { src: poster, srcSet: undefined }
  }
  if (!CLD.test(m.url)) return { src: m.url, srcSet: undefined }
  return {
    src: cldTransform(m.url, 'f_auto,q_auto,c_limit,w_1600'),
    srcSet: widths.map((w) => `${cldTransform(m.url, `f_auto,q_auto,c_limit,w_${w}`)} ${w}w`).join(', '),
  }
}

/** Video URL with automatic codec/quality. */
export const mediaVideo = (m: Media) => cldTransform(m.url, 'q_auto,vc_auto')
