import { useId, useState, type ReactNode } from 'react'

/** Small, dependency-free charts for the studio dashboard (single series each, so no legends). */

const fmt = (n: number) => new Intl.NumberFormat('en-KE').format(n)
const shortDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/** Progress ring with an optional icon or label in the middle. `value` is 0–1. */
export function Ring({ value, size = 88, stroke = 7, className = 'text-espresso', track = 'text-beige', dashed = false, children }: { value: number; size?: number; stroke?: number; className?: string; track?: string; dashed?: boolean; children?: ReactNode }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(1, value))
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={stroke} className={track} strokeDasharray={dashed ? '3 5' : undefined} />
        {v > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="currentColor"
            strokeWidth={stroke}
            strokeLinecap="round"
            className={`${className} transition-[stroke-dashoffset] duration-700 ease-out`}
            strokeDasharray={c}
            strokeDashoffset={c * (1 - v)}
          />
        )}
      </svg>
      <div className="relative">{children}</div>
    </div>
  )
}

/** Thin progress bar (Waze-style badges, playbook progress). */
export function Bar({ value, className = 'bg-espresso' }: { value: number; className?: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-beige/80" aria-hidden>
      <div className={`h-full rounded-full ${className} transition-[width] duration-700`} style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </div>
  )
}

/** Tiny trend line for stat cards. Decorative: the number beside it carries the meaning. */
export function Sparkline({ points, className = 'text-taupe', height = 36 }: { points: number[]; className?: string; height?: number }) {
  const id = useId()
  if (points.length < 2) return <div style={{ height }} />
  const max = Math.max(1, ...points)
  const w = 100
  const xy = points.map((p, i) => [(i / (points.length - 1)) * w, height - 3 - (p / max) * (height - 6)] as const)
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)},${y.toFixed(2)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" className={`block w-full ${className}`} style={{ height }} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.25" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${w},${height} L0,${height} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

/** Area chart for the dark analytics card, with a tap/hover readout of each day. */
export function AreaChart({ days, unit }: { days: { day: string; value: number }[]; unit: string }) {
  const id = useId()
  const [hover, setHover] = useState<number | null>(null)
  const h = 120
  const w = 300
  const max = Math.max(1, ...days.map((d) => d.value))
  const n = Math.max(1, days.length - 1)
  const xy = days.map((d, i) => [(i / n) * w, h - 4 - (d.value / max) * (h - 12)] as const)
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const ticks = days.length > 1 ? [0, Math.round(n / 2), n] : [0]
  const active = hover != null ? days[hover] : null
  const pick = (clientX: number, el: Element) => {
    const r = el.getBoundingClientRect()
    setHover(Math.max(0, Math.min(n, Math.round(((clientX - r.left) / r.width) * n))))
  }
  return (
    <figure className="mt-4">
      <div className="flex gap-3">
        <div
          className="relative min-w-0 flex-1 touch-pan-y"
          onPointerMove={(e) => pick(e.clientX, e.currentTarget)}
          onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
          onPointerLeave={() => setHover(null)}
        >
          <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="block h-32 w-full" role="img" aria-label={`${unit} per day, last ${days.length} days. Highest ${fmt(max)}.`}>
            <defs>
              <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="#d9c3a5" stopOpacity="0.35" />
                <stop offset="1" stopColor="#d9c3a5" stopOpacity="0" />
              </linearGradient>
            </defs>
            <line x1="0" x2={w} y1={h - 0.5} y2={h - 0.5} stroke="rgb(248 246 241 / 0.15)" vectorEffect="non-scaling-stroke" />
            <path d={`${line} L${w},${h} L0,${h} Z`} fill={`url(#${id})`} />
            <path d={line} fill="none" stroke="#d9c3a5" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
            {hover != null && <line x1={xy[hover][0]} x2={xy[hover][0]} y1="0" y2={h} stroke="rgb(248 246 241 / 0.35)" vectorEffect="non-scaling-stroke" />}
          </svg>
          {hover != null && (
            <span className="pointer-events-none absolute top-0 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ivory ring-2 ring-espresso" style={{ left: `${(xy[hover][0] / w) * 100}%`, top: `${(xy[hover][1] / h) * 100}%` }} />
          )}
          {active && (
            <div className="pointer-events-none absolute -top-2 rounded-lg bg-ivory px-2.5 py-1 text-xs text-espresso shadow-lg" style={{ left: `clamp(0px, calc(${(hover! / n) * 100}% - 3.5rem), calc(100% - 7rem))` }}>
              <span className="font-semibold tabular-nums">{fmt(active.value)}</span> {unit} · {shortDay(active.day)}
            </div>
          )}
        </div>
        <div className="flex flex-col justify-between pb-0.5 text-right text-[0.7rem] tabular-nums text-ivory/60">
          <span>{fmt(max)}</span>
          <span>0</span>
        </div>
      </div>
      <div className="mr-8 mt-2 flex justify-between text-[0.7rem] tabular-nums text-ivory/60">
        {ticks.map((t) => (
          <span key={t}>{days[t] ? shortDay(days[t].day) : ''}</span>
        ))}
      </div>
    </figure>
  )
}

/** Column chart (inquiries per week) for the dark analytics card. */
export function Columns({ buckets, unit }: { buckets: { label: string; value: number }[]; unit: string }) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(1, ...buckets.map((b) => b.value))
  return (
    <figure className="mt-4">
      <div className="flex gap-3">
        <div className="flex h-32 min-w-0 flex-1 items-end gap-2 border-b border-ivory/15" role="img" aria-label={`${unit} per week: ${buckets.map((b) => `${b.label} ${b.value}`).join(', ')}`}>
          {buckets.map((b, i) => (
            <div key={b.label} className="group relative flex h-full flex-1 items-end justify-center" onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} onPointerDown={() => setHover(i)}>
              <div className={`w-full max-w-9 rounded-t-[4px] transition-colors ${hover === i ? 'bg-ivory' : 'bg-[#d9c3a5]'}`} style={{ height: `${Math.max(b.value ? 4 : 0, (b.value / max) * 100)}%` }} />
              {hover === i && (
                <span className="pointer-events-none absolute -top-2 whitespace-nowrap rounded-lg bg-ivory px-2 py-0.5 text-xs text-espresso shadow-lg">
                  <span className="font-semibold tabular-nums">{b.value}</span> {unit}
                </span>
              )}
            </div>
          ))}
        </div>
        <div className="flex flex-col justify-between pb-0.5 text-right text-[0.7rem] tabular-nums text-ivory/60">
          <span>{fmt(max)}</span>
          <span>0</span>
        </div>
      </div>
      <div className="mr-8 mt-2 flex gap-2 text-[0.7rem] text-ivory/60">
        {buckets.map((b) => (
          <span key={b.label} className="flex-1 text-center">
            {b.label}
          </span>
        ))}
      </div>
    </figure>
  )
}
