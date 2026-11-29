import { Sparkles } from 'lucide-react'
import type { InquiryType } from '../../../lib/inquiries'

export interface Draft {
  type: InquiryType
  propertyType: string
  rooms: string[]
  design: string // concept slug, or '' for "not sure yet"
  scope: string
  sqm: number
  includeBudget: boolean
  date: string // '' = flexible
  location: string
  name: string
  phone: string
  email: string
  notes: string
}

/** The "mood summary": the client's brief at a glance, with the chosen palette across the top. */
export function BriefCard({
  draft,
  conceptName,
  conceptStyle,
  palette,
  rooms,
  estimate,
  moodboard = [],
  onEdit,
}: {
  draft: Draft
  conceptName?: string
  conceptStyle?: string
  palette?: { name: string; hex: string }[]
  rooms: string[]
  estimate?: string
  moodboard?: string[]
  onEdit?: (step: number) => void
}) {
  const date = draft.date ? new Date(`${draft.date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) : 'Flexible'
  const rows: [string, string, number][] = [
    ['Request', draft.type === 'site-visit' ? 'Site visit' : 'Consultation', 0],
    ['Property', [draft.propertyType, rooms.join(', ')].filter(Boolean).join(' · ') || '—', 0],
    ['Style', conceptName ? `${conceptName}, ${conceptStyle}` : 'Not sure yet', 1],
    ['Budget', estimate ?? 'Not shared', 2],
    ['When', date, 3],
    ['Where', draft.location || '—', 3],
  ]
  if (moodboard.length) rows.push(['Moodboard', moodboard.join(', '), 0])
  return (
    <div className="overflow-hidden border border-line bg-white">
      <div className="flex h-3" aria-hidden>
        {(palette?.length ? palette : [{ name: 'Ivory', hex: '#f8f6f1' }, { name: 'Beige', hex: '#e9dfd1' }, { name: 'Taupe', hex: '#a78b70' }, { name: 'Espresso', hex: '#45382f' }]).map((p) => (
          <span key={p.hex} className="flex-1" style={{ background: p.hex }} />
        ))}
      </div>
      <div className="p-5 sm:p-6">
        <p className="eyebrow flex items-center gap-2">
          <Sparkles className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden /> Your brief
        </p>
        <dl className="mt-4 divide-y divide-line text-sm">
          {rows.map(([k, v, s]) => (
            <div key={k} className="flex items-baseline gap-4 py-2.5">
              <dt className="w-20 shrink-0 text-ink-soft">{k}</dt>
              <dd className="flex-1">{v}</dd>
              {onEdit && (
                <button type="button" onClick={() => onEdit(s)} className="link-underline shrink-0 text-[0.8rem] font-medium" aria-label={`Edit ${k.toLowerCase()}`}>
                  Edit
                </button>
              )}
            </div>
          ))}
        </dl>
      </div>
    </div>
  )
}
