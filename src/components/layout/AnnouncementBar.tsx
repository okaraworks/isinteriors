import { useState } from 'react'
import { Link } from 'react-router'
import { useContent } from '../../content/store'

const KEY = 'isoe:announcement-dismissed'

/** Slim offer/news bar set in /studio/marketing. Dismissed per message for the visit. */
export function AnnouncementBar() {
  const { announcement: a } = useContent().marketing
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(KEY)
    } catch {
      return null
    }
  })
  if (!a.active || !a.text || dismissed === a.text) return null
  const link =
    a.href && a.linkLabel ? (
      a.href.startsWith('/') ? (
        <Link to={a.href} className="link-underline ml-3 whitespace-nowrap font-semibold">
          {a.linkLabel} →
        </Link>
      ) : (
        <a href={a.href} target="_blank" rel="noopener noreferrer" className="link-underline ml-3 whitespace-nowrap font-semibold">
          {a.linkLabel} ↗
        </a>
      )
    ) : null
  return (
    <div role="region" aria-label="Announcement" className="relative bg-espresso px-10 py-2 text-center text-xs text-ivory sm:text-[0.8rem]">
      <span>{a.text}</span>
      {link}
      <button
        type="button"
        aria-label="Dismiss announcement"
        className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center text-ivory/70 hover:text-ivory"
        onClick={() => {
          setDismissed(a.text)
          try {
            sessionStorage.setItem(KEY, a.text)
          } catch {
            /* ignore */
          }
        }}
      >
        ×
      </button>
    </div>
  )
}
