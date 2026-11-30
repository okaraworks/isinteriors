import { useState, type FormEvent } from 'react'
import { aiImagesEnabled, chatGptPrompt, chatGptUrl, generateMoodImage, type AiMoodImage } from '../../lib/aiImages'
import { copyText } from '../../lib/studioData'
import { Button } from '../ui/Button'

/** Ready-made ideas, written for homes and workplaces the studio designs in Kenya. */
const IDEAS = [
  'Warm minimalist living room in a Nairobi apartment, travertine coffee table, linen sofa',
  'Calm primary bedroom with oak headboard wall, soft beige linen and brass reading lights',
  'Open kitchen with walnut cabinets, terrazzo counters and a large window to a garden',
  'Boutique office lounge with olive velvet seating, fluted wood panels and warm lighting',
  'Spa-like bathroom in honed stone with a walk-in shower and terracotta accents',
  'Dining room with a round oak table, rattan pendant and earthy Kenyan textiles',
]

interface Props {
  images: AiMoodImage[]
  selectedIds: string[]
  full: boolean
  /** Labels of colours and materials on the board, offered as a palette hint. */
  palette: string[]
  onAdd: (img: AiMoodImage) => void
  onToggle: (id: string) => void
  onDelete: (id: string) => void
}

export function AiImagePanel({ images, selectedIds, full, palette, onAdd, onToggle, onDelete }: Props) {
  const [prompt, setPrompt] = useState('')
  const [usePalette, setUsePalette] = useState(true)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)
  const hints = usePalette ? palette : []
  const text = prompt.trim()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (text.length < 4) return setMsg({ tone: 'error', text: 'Describe the room you have in mind first.' })
    setMsg(null)
    if (!aiImagesEnabled) {
      const ok = await copyText(chatGptPrompt(text, hints))
      setMsg({ tone: 'ok', text: ok ? 'Prompt copied. Paste it into ChatGPT, then save the image you like.' : 'Copy the prompt below into ChatGPT.' })
      return
    }
    setBusy(true)
    try {
      const img = await generateMoodImage(text, hints)
      onAdd(img)
      setMsg({ tone: 'ok', text: `Added to your board.${typeof img.remaining === 'number' ? ` ${img.remaining} more image${img.remaining === 1 ? '' : 's'} today.` : ''}` })
    } catch (err) {
      setMsg({ tone: 'error', text: err instanceof Error ? err.message : 'Something went wrong. Please try again.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-6">
      <form onSubmit={submit}>
        <label htmlFor="ai-prompt" className="text-sm text-ink-soft">
          {aiImagesEnabled ? 'Describe a room and we will imagine it for your board.' : 'Describe a room and get a ready-made prompt for ChatGPT.'}
        </label>
        <textarea
          id="ai-prompt"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          maxLength={300}
          rows={3}
          placeholder="e.g. Warm minimalist living room with travertine and pale oak"
          className="mt-2 block w-full resize-none border border-line bg-white px-3 py-2.5 text-base outline-none placeholder:text-ink-soft/70 focus:border-espresso"
        />
        <div className="mt-3 flex flex-wrap gap-2" aria-label="Prompt ideas">
          {IDEAS.map((idea) => (
            <button
              key={idea}
              type="button"
              onClick={() => setPrompt(idea)}
              className="border border-line bg-ivory/70 px-3 py-1.5 text-left text-[0.8125rem] text-ink transition hover:border-espresso"
            >
              {idea.split(',')[0]}
            </button>
          ))}
        </div>
        {palette.length > 0 && (
          <label className="mt-4 flex items-start gap-2 text-sm text-ink-soft">
            <input type="checkbox" checked={usePalette} onChange={(e) => setUsePalette(e.target.checked)} className="mt-1 accent-espresso" />
            <span>
              Use my board’s palette: <span className="text-ink">{palette.join(', ')}</span>
            </span>
          </label>
        )}
        <div className="mt-5 flex flex-wrap items-center gap-4">
          {aiImagesEnabled ? (
            <Button type="submit" disabled={busy || full} aria-busy={busy}>
              {busy ? 'Imagining your room…' : full ? 'Board is full' : 'Generate image'}
            </Button>
          ) : (
            <>
              <Button type="submit">Copy prompt</Button>
              <a
                href={chatGptUrl(chatGptPrompt(text, hints))}
                target="_blank"
                rel="noopener noreferrer"
                className="link-underline text-[0.75rem] font-semibold uppercase tracking-[0.2em] text-espresso"
              >
                Open in ChatGPT ↗
              </a>
            </>
          )}
        </div>
        <p role="status" aria-live="polite" className={`mt-3 min-h-[1.25rem] text-sm ${msg?.tone === 'error' ? 'text-[#9a3b25]' : 'text-ink-soft'}`}>
          {msg?.text}
        </p>
        {busy && <div className="mt-2 aspect-square w-32 animate-pulse bg-line/60" aria-hidden="true" />}
        {!aiImagesEnabled && text && (
          <p className="mt-2 border-l-2 border-line pl-3 text-[0.8125rem] leading-relaxed text-ink-soft">{chatGptPrompt(text, hints)}</p>
        )}
      </form>

      {images.length > 0 && (
        <ul className="mt-6 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {images.map((img) => {
            const on = selectedIds.includes(img.id)
            return (
              <li key={img.id} className="group relative">
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => onToggle(img.id)}
                  disabled={!on && full}
                  className="block w-full text-left disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span className={`relative block aspect-square overflow-hidden ${on ? 'outline outline-1 outline-offset-2 outline-espresso' : ''}`}>
                    <img src={img.src} alt={`AI concept: ${img.prompt}`} className="absolute inset-0 h-full w-full object-cover" />
                    <span className={`absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full text-[0.75rem] ${on ? 'bg-espresso text-ivory' : 'bg-ivory/80 text-espresso'}`}>
                      {on ? '✓' : '+'}
                    </span>
                  </span>
                  <span className="mt-1.5 block truncate text-[0.75rem] text-ink-soft">{img.label}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(img.id)}
                  aria-label={`Delete image: ${img.label}`}
                  className="absolute left-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-ivory/85 text-sm text-espresso opacity-0 transition focus:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
                >
                  ×
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {aiImagesEnabled && <p className="mt-4 text-xs text-ink-soft">AI images are concept sketches to share your taste. Real finishes are chosen with you during the consultation.</p>}
    </div>
  )
}
