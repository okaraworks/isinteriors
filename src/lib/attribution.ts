/**
 * First-touch marketing source ("instagram / bio", "google.com", "direct").
 * Kept only in this browser for 30 days and sent along with an inquiry the
 * visitor chooses to submit, so the studio can see which channels bring work.
 */
const KEY = 'isoe:source'
const TTL = 30 * 24 * 3600 * 1000

export function captureSource() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null') as { s: string; t: number } | null
    const q = new URLSearchParams(location.search)
    const utm = q.get('utm_source')
    let s: string | null = null
    if (utm) s = [utm, q.get('utm_medium'), q.get('utm_campaign')].filter(Boolean).join(' / ')
    else if (!saved || Date.now() - saved.t > TTL) {
      const ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : ''
      s = ref && ref !== location.hostname.replace(/^www\./, '') ? ref : 'direct'
    }
    if (s) localStorage.setItem(KEY, JSON.stringify({ s: s.toLowerCase().replace(/[^\w ./-]/g, '').slice(0, 80), t: Date.now() }))
  } catch {
    /* storage unavailable */
  }
}

export function getSource(): string | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null') as { s: string; t: number } | null
    return saved && Date.now() - saved.t <= TTL ? saved.s : null
  } catch {
    return null
  }
}
