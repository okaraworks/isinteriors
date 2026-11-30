import { Check } from 'lucide-react'
import { useMemo } from 'react'
import { useContent } from '../../../content/store'
import { moneyFormatter, sampleJobs, stageIndex, STAGES, type JobRow, type StageId } from '../../../lib/jobs'

export const card = 'rounded-[1.5rem] border border-line bg-white'
export const pill = 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.7rem] font-medium'
export const btn = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-medium transition hover:border-espresso disabled:opacity-40'
export const btnDark = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-espresso px-5 text-sm font-semibold text-ivory shadow-sm transition hover:bg-[#5a4a3e] disabled:opacity-40'
export const input = 'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-[16px] outline-none focus:border-espresso sm:text-sm'

/** Sample projects shared by the list and detail pages in preview builds (not saved anywhere). */
let previewStore: JobRow[] | null = null
export const previewJobs = () => (previewStore ??= sampleJobs())
export const setPreviewJob = (j: JobRow) => {
  const all = previewJobs()
  previewStore = all.some((x) => x.id === j.id) ? all.map((x) => (x.id === j.id ? j : x)) : [...all, j]
}
export const removePreviewJob = (id: string) => {
  previewStore = previewJobs().filter((x) => x.id !== id)
}

export function useMoney() {
  const { site } = useContent()
  return useMemo(() => ({ fmt: moneyFormatter(site.currency), currency: site.currency }), [site.currency])
}

const STAGE_TONE = ['bg-[#efe6da] text-espresso', 'bg-[#e6dccd] text-espresso', 'bg-[#f3e3c8] text-[#6b4a17]', 'bg-[#dfe6dc] text-[#34503a]', 'bg-[#d9e2ea] text-[#2c4660]', 'bg-espresso text-ivory']
export const stageTone = (s: StageId) => STAGE_TONE[stageIndex(s)]

export function StagePill({ stage }: { stage: StageId }) {
  return <span className={`${pill} ${stageTone(stage)}`}>{STAGES[stageIndex(stage)].label}</span>
}

/** Six dots joined by a line; reached stages are filled. Compact for cards. */
export function StageDots({ stage }: { stage: StageId }) {
  const at = stageIndex(stage)
  return (
    <div className="flex items-center" aria-label={`Stage ${at + 1} of ${STAGES.length}: ${STAGES[at].label}`} role="img">
      {STAGES.map((s, i) => (
        <span key={s.id} className="flex flex-1 items-center last:flex-none">
          <span className={`size-2.5 shrink-0 rounded-full ${i < at ? 'bg-espresso' : i === at ? 'bg-bronze ring-4 ring-bronze/20' : 'bg-beige'}`} />
          {i < STAGES.length - 1 && <span className={`h-0.5 flex-1 ${i < at ? 'bg-espresso' : 'bg-beige'}`} />}
        </span>
      ))}
    </div>
  )
}

/** Big tappable stepper for the project page. */
export function StageStepper({ stage, dates, onPick }: { stage: StageId; dates: Partial<Record<StageId, string>>; onPick?: (s: StageId) => void }) {
  const at = stageIndex(stage)
  return (
    <ol className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 sm:grid sm:grid-cols-6 sm:overflow-visible">
      {STAGES.map((s, i) => {
        const done = i < at
        const now = i === at
        const inner = (
          <>
            <span className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${done ? 'bg-espresso text-ivory' : now ? 'bg-bronze text-white' : 'bg-beige text-ink-soft'}`}>{done ? <Check className="size-4" aria-hidden /> : i + 1}</span>
            <span className="min-w-0 text-left">
              <span className="block text-sm font-medium leading-tight">{s.label}</span>
              <span className="block text-[0.7rem] text-ink-soft">{dates[s.id] ? new Date(`${dates[s.id]}T12:00:00Z`).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : now ? 'Now' : ''}</span>
            </span>
          </>
        )
        const cls = `flex min-w-[8.5rem] snap-start items-center gap-2.5 rounded-2xl border px-3 py-2.5 sm:min-w-0 ${now ? 'border-bronze bg-[#fbf5ec]' : 'border-line bg-white'}`
        return (
          <li key={s.id} className="shrink-0 sm:shrink">
            {onPick ? (
              <button type="button" onClick={() => onPick(s.id)} aria-current={now ? 'step' : undefined} className={`${cls} w-full transition hover:border-espresso`} title={s.hint}>
                {inner}
              </button>
            ) : (
              <div className={cls} aria-current={now ? 'step' : undefined}>
                {inner}
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
}

/** Horizontal meter: `parts` stacked in order, with an optional limit marker. */
export function Meter({ value, max, className = 'bg-espresso', over = 'bg-[#b5523b]' }: { value: number; max: number; className?: string; over?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return (
    <div className="h-2.5 overflow-hidden rounded-full bg-beige/80" aria-hidden>
      <div className={`h-full rounded-full transition-[width] duration-500 ${max > 0 && value > max ? over : className}`} style={{ width: `${pct}%` }} />
    </div>
  )
}
