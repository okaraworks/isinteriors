/**
 * ISOE Interiors — mood-board image proxy (Cloudflare Worker).
 *
 * POST /generate  { prompt: string, palette?: string[] }
 *   → 200 { image: "data:image/jpeg;base64,…", prompt, remaining }
 *   → 4xx/5xx { error: "friendly message" }
 *
 * Protections: origin allow-list, prompt length + simple content checks,
 * per-visitor and site-wide daily caps (KV), OpenAI's own moderation, and the
 * prompt is always wrapped as an interior-design photo so the tool can't be
 * used as a general image generator. Secret: OPENAI_API_KEY (wrangler secret put).
 */

const STYLE =
  'Editorial interior design photograph, natural daylight, realistic materials and textures, ' +
  'calm and liveable, styled by a high-end interior design studio. No people, no text, no logos, no watermarks.'

const BLOCKED = /\b(nude|naked|nsfw|sex|gore|weapon|gun|celebrity|logo|trademark)\b/i

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || ''
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean)
    const okOrigin = allowed.includes(origin)
    const cors = {
      'Access-Control-Allow-Origin': okOrigin ? origin : allowed[0] || '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    }
    const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

    if (request.method === 'OPTIONS') return new Response(null, { status: okOrigin ? 204 : 403, headers: cors })
    const url = new URL(request.url)
    if (url.pathname !== '/generate' || request.method !== 'POST') return json({ error: 'Not found' }, 404)
    if (!okOrigin) return json({ error: 'This site is not allowed to use the image service.' }, 403)
    if (!env.OPENAI_API_KEY) return json({ error: 'The image service is not set up yet.' }, 503)

    let body
    try {
      body = await request.json()
    } catch {
      return json({ error: 'Invalid request.' }, 400)
    }
    const prompt = String(body?.prompt ?? '').replace(/\s+/g, ' ').trim()
    if (prompt.length < 4 || prompt.length > 300) return json({ error: 'Describe your room in 4 to 300 characters.' }, 400)
    if (BLOCKED.test(prompt)) return json({ error: 'Please describe a room, its colours and materials.' }, 400)
    const palette = Array.isArray(body?.palette)
      ? body.palette.filter((p) => typeof p === 'string' && /^[A-Za-z #0-9-]{2,30}$/.test(p)).slice(0, 8)
      : []

    // Daily limits (UTC day). KV is eventually consistent, which is fine for soft caps.
    const day = new Date().toISOString().slice(0, 10)
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown'
    const ipKey = `ip:${day}:${await sha(ip)}`
    const siteKey = `site:${day}`
    const perVisitor = Number(env.PER_VISITOR_DAILY || 5)
    const perSite = Number(env.SITE_DAILY || 60)
    const [ipCount, siteCount] = await Promise.all([env.LIMITS.get(ipKey), env.LIMITS.get(siteKey)]).then((v) => v.map((n) => Number(n || 0)))
    if (ipCount >= perVisitor) return json({ error: `You have made ${perVisitor} images today. Come back tomorrow, or book a consultation and we'll design it with you.`, remaining: 0 }, 429)
    if (siteCount >= perSite) return json({ error: 'Our image studio is busy today. Please try again tomorrow.', remaining: 0 }, 429)
    // Count before calling OpenAI so parallel requests can't slip past the cap.
    await Promise.all([
      env.LIMITS.put(ipKey, String(ipCount + 1), { expirationTtl: 172800 }),
      env.LIMITS.put(siteKey, String(siteCount + 1), { expirationTtl: 172800 }),
    ])

    const full = `${STYLE} The room: ${prompt}.${palette.length ? ` Colour and material palette: ${palette.join(', ')}.` : ''}`
    const res = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: env.OPENAI_IMAGE_MODEL || 'gpt-image-1-mini',
        prompt: full,
        n: 1,
        size: '1024x1024',
        quality: env.IMAGE_QUALITY || 'low',
        output_format: 'jpeg',
        output_compression: 80,
        moderation: 'auto',
      }),
    })
    if (!res.ok) {
      // Give the visitor their attempt back when the failure wasn't their fault.
      await env.LIMITS.put(ipKey, String(ipCount), { expirationTtl: 172800 })
      const detail = await res.text().catch(() => '')
      console.log('openai error', res.status, detail.slice(0, 500))
      if (res.status === 400 && /safety|moderation/i.test(detail)) return json({ error: 'That description was declined by the image safety filter. Try describing the room differently.' }, 400)
      return json({ error: 'The image could not be made right now. Please try again in a minute.' }, 502)
    }
    const data = await res.json()
    const b64 = data?.data?.[0]?.b64_json
    if (!b64) return json({ error: 'The image could not be made right now. Please try again in a minute.' }, 502)
    return json({ image: `data:image/jpeg;base64,${b64}`, prompt, remaining: Math.max(0, perVisitor - ipCount - 1) })
  },
}

async function sha(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(buf)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('')
}
