import { useEffect, useRef, useState } from 'react'

/**
 * True once the element comes within `margin` of the screen. Used to hold
 * off below-the-fold photos until the visitor is close, so the first screen
 * (the hero) gets the phone's bandwidth to itself.
 */
export function useNearViewport<T extends Element>(margin = '400px', enabled = true) {
  const ref = useRef<T>(null)
  const [near, setNear] = useState(!enabled)
  useEffect(() => {
    if (near) return
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setNear(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true)
          io.disconnect()
        }
      },
      { rootMargin: `${margin} ${margin}` },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [near, margin])
  return [ref, near] as const
}
