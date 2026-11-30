import { ArrowDownRight, ArrowUpRight, ChevronsUpDown, Download, ExternalLink, Globe, Minus, RefreshCw } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useId, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { StudioShell } from '../components/studio/StudioShell'
import { concepts } from '../data/concepts'
import { firebaseEnabled, getDb } from '../lib/firebase'
import { dayList, type Ranked } from '../lib/statsAggregate'
import { downloadCsv } from '../lib/studioData'

const LeafletMap = lazy(() => import('../components/map/LeafletMap').then((m) => ({ default: m.LeafletMap })))

interface VisitEvent {
  type: string
  path: string
  design: string | null
  device: string
  referrer: string | null
  newVisitor: boolean
  day: string
  /** Milliseconds; from Firestore's createdAt (sample data sets it directly). */
  at?: number
  browser?: string | null
  os?: string | null
  screen?: string | null
  country?: string | null
  region?: string | null
  city?: string | null
}

const RANGES = [
  { n: 1, label: 'Today' },
  { n: 7, label: 'Last 7 days' },
  { n: 30, label: 'Last 30 days' },
  { n: 90, label: 'Last 90 days' },
] as const
type Range = (typeof RANGES)[number]['n']

const fmt = (n: number) => new Intl.NumberFormat('en-KE').format(n)
const designName = (s: string) => concepts.find((c) => c.slug === s)?.name ?? s
const PAGE: Record<string, string> = { '/': 'Home', '/designs': 'Designs', '/services': 'Services', '/projects': 'Projects', '/book-a-site-visit': 'Book a site visit', '/privacy': 'Privacy' }
const pageName = (p: string) => PAGE[p] ?? (p.startsWith('/designs/') ? `Design · ${designName(p.slice(9))}` : p)
const cap = (s: string) => s[0]?.toUpperCase() + s.slice(1)
/** First page of each visit carries the device and location details. */
const isVisit = (e: VisitEvent) => e.type === 'pageview' && !!(e.browser || e.country)

function rank(list: (string | null | undefined)[], top = 8, label: (k: string) => string = (k) => k): Ranked[] {
  const m = new Map<string, number>()
  for (const k of list) if (k) m.set(k, (m.get(k) ?? 0) + 1)
  return [...m.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, top)
    .map(([key, value]) => ({ key, label: label(key), value }))
}

function sample(): VisitEvent[] {
  const pick = <T,>(a: readonly T[], i: number) => a[i % a.length]
  const cities: [string, string, string][] = [
    ['Kenya', 'Nairobi County', 'Nairobi'],
    ['Kenya', 'Nairobi County', 'Nairobi'],
    ['Kenya', 'Mombasa County', 'Mombasa'],
    ['Kenya', 'Kiambu County', 'Ruiru'],
    ['United Kingdom', 'England', 'London'],
    ['United Arab Emirates', 'Dubai', 'Dubai'],
  ]
  const days = dayList(180)
  const now = Date.now()
  return Array.from({ length: 1400 }, (_, i) => {
    const [country, region, city] = pick(cities, (i * 7) % 11)
    // Busier recently, and a handful in the last half hour so the live card has something to show.
    const back = i < 6 ? i * 4 * 60000 : Math.pow((i % 997) / 997, 1.6) * 180 * 86400000
    const at = now - back
    const day = new Date(at).toISOString().slice(0, 10)
    const first = i % 3 === 0
    return {
      type: i % 11 === 0 ? 'like' : 'pageview',
      path: pick(['/', '/designs', '/projects', '/book-a-site-visit', '/services', `/designs/${pick(concepts, i).slug}`], i),
      design: i % 11 === 0 ? pick(concepts, i).slug : null,
      device: pick(['mobile', 'mobile', 'desktop', 'tablet'], i),
      referrer: first ? pick([null, 'instagram.com', 'google.com', null, 'wa.me', 'pinterest.com', 'instagram.com'], Math.floor(i / 3)) : null,
      newVisitor: first,
      day: days.includes(day) ? day : days[days.length - 1],
      at,
      ...(first
        ? { browser: pick(['Chrome', 'Safari', 'Chrome', 'Samsung Internet', 'Edge'], i / 3), os: pick(['Android', 'iOS', 'Android', 'Windows', 'macOS'], i / 3), screen: pick(['390x844', '412x915', '1920x1080', '1440x900', '360x800'], i / 3), country, region, city }
        : {}),
    }
  })
}

export default function StudioVisitors() {
  const empty = !firebaseEnabled && typeof location !== 'undefined' && new URLSearchParams(location.search).has('empty')
  const all = useMemo(() => (empty ? [] : sample()), [empty])
  return (
    <StudioShell title="Visitors" intro="Who is looking at the website, where they come from and what they look at." preview={<SamplePreview all={all} />}>
      {() => <LiveVisitors />}
    </StudioShell>
  )
}

function SamplePreview({ all }: { all: VisitEvent[] }) {
  const [range, setRange] = useState<Range>(30)
  const from = dayList(range * 2)[0]
  return <Visitors events={all.filter((e) => e.day >= from)} live={all.filter((e) => (e.at ?? 0) > Date.now() - 30 * 60000)} range={range} onRange={setRange} sample />
}

function LiveVisitors() {
  const [range, setRange] = useState<Range>(30)
  const [events, setEvents] = useState<VisitEvent[]>([])
  const [live, setLive] = useState<VisitEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tick, setTick] = useState(0)
  const toEvent = (d: { data: () => unknown }) => {
    const x = d.data() as VisitEvent & { createdAt?: { toMillis: () => number } }
    return { ...x, at: x.createdAt?.toMillis?.() }
  }

  useEffect(() => {
    let off = false
    void (async () => {
      try {
        const db = await getDb()
        const { collection, getDocs, query, where } = await import('firebase/firestore')
        // Fetch the previous period too (up to 30 days) so each number can show its change.
        const days = range <= 30 ? range * 2 : range
        const snap = await getDocs(query(collection(db, 'events'), where('day', '>=', dayList(days)[0])))
        if (!off) {
          setEvents(snap.docs.map(toEvent))
          setError(null)
        }
      } catch {
        if (!off) setError('Could not load visitor data. Check that this account is an admin and the rules are deployed.')
      } finally {
        if (!off) setLoading(false)
      }
    })()
    return () => {
      off = true
    }
  }, [range, tick])

  // People on the site right now: refreshed every minute while the page is open.
  useEffect(() => {
    let off = false
    const load = async () => {
      if (document.hidden) return
      try {
        const db = await getDb()
        const { collection, getDocs, query, where, Timestamp } = await import('firebase/firestore')
        const snap = await getDocs(query(collection(db, 'events'), where('createdAt', '>=', Timestamp.fromMillis(Date.now() - 30 * 60000))))
        if (!off) setLive(snap.docs.map(toEvent))
      } catch {
        /* the live card is a nicety */
      }
    }
    void load()
    const t = window.setInterval(() => void load(), 60000)
    return () => {
      off = true
      window.clearInterval(t)
    }
  }, [tick])

  return (
    <>
      {error && (
        <p role="alert" className="mb-6 text-sm text-[#9a3b2e]">
          {error}
        </p>
      )}
      <Visitors
        events={events}
        live={live}
        range={range}
        onRange={(r) => {
          setLoading(true)
          setRange(r)
        }}
        onRefresh={() => {
          setLoading(true)
          setTick((t) => t + 1)
        }}
        loading={loading}
      />
    </>
  )
}

interface Period {
  views: number
  visits: number
  saved: number
}
const summarize = (list: VisitEvent[]): Period => ({
  views: list.filter((e) => e.type === 'pageview').length,
  visits: list.filter(isVisit).length,
  saved: list.filter((e) => e.type === 'like').length,
})

function Visitors({ events, live, range, onRange, onRefresh, loading, sample: isSample }: { events: VisitEvent[]; live: VisitEvent[]; range: Range; onRange: (r: Range) => void; onRefresh?: () => void; loading?: boolean; sample?: boolean }) {
  const data = useMemo(() => {
    const days = dayList(range)
    const from = days[0]
    const cur = events.filter((e) => e.day >= from)
    const prevDays = dayList(range * 2).slice(0, range)
    const prev = range <= 30 ? events.filter((e) => e.day >= prevDays[0] && e.day < from) : null
    const views = cur.filter((e) => e.type === 'pageview')
    const visits = cur.filter(isVisit)
    const likes = cur.filter((e) => e.type === 'like' && e.design)

    // Chart buckets: hours for "Today", days otherwise.
    let series: { key: string; label: string; visits: number; views: number }[]
    if (range === 1) {
      series = Array.from({ length: 24 }, (_, h) => ({ key: String(h), label: `${String(h).padStart(2, '0')}:00`, visits: 0, views: 0 }))
      for (const e of views) {
        if (e.at == null) continue
        const b = series[new Date(e.at).getHours()]
        b.views++
        if (isVisit(e)) b.visits++
      }
    } else {
      const m = new Map(days.map((d) => [d, { key: d, label: new Date(`${d}T12:00:00Z`).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', timeZone: 'UTC' }), visits: 0, views: 0 }]))
      for (const e of views) {
        const b = m.get(e.day)
        if (!b) continue
        b.views++
        if (isVisit(e)) b.visits++
      }
      series = [...m.values()]
    }

    return {
      now: summarize(cur),
      prev: prev ? summarize(prev) : null,
      series,
      pages: rank(views.map((e) => e.path), 8, pageName),
      landing: rank(visits.map((e) => e.path), 8, pageName),
      liked: rank(likes.map((e) => e.design), 8, designName),
      referrers: rank(visits.map((e) => e.referrer ?? 'direct'), 8, (k) => (k === 'direct' ? 'Direct / typed in' : k)),
      countries: rank(visits.map((e) => e.country)),
      cities: rank(visits.map((e) => (e.city ? `${e.city}${e.country ? `, ${e.country}` : ''}` : null))),
      devices: rank(views.map((e) => e.device), 8, cap),
      browsers: rank(visits.map((e) => e.browser)),
      os: rank(visits.map((e) => e.os)),
      screens: rank(visits.map((e) => e.screen), 6),
      recent: [...visits].sort((a, b) => (b.at ?? 0) - (a.at ?? 0) || b.day.localeCompare(a.day)).slice(0, 40),
      empty: !loading && cur.length === 0,
    }
  }, [events, range, loading])

  const exportCsv = useCallback(() => {
    const cols = ['day', 'path', 'device', 'browser', 'os', 'screen', 'city', 'region', 'country', 'referrer', 'newVisitor'] as const
    downloadCsv(`isoe-visits-${new Date().toISOString().slice(0, 10)}.csv`, [[...cols], ...data.recent.map((e) => cols.map((c) => e[c] ?? ''))])
  }, [data.recent])

  const people = live.filter(isVisit).length || new Set(live.map((e) => `${e.device}${e.browser ?? ''}${e.city ?? ''}`)).size
  const n = data.now
  const p = data.prev
  const perVisit = (x: Period) => (x.visits ? x.views / x.visits : 0)
  const label = RANGES.find((r) => r.n === range)?.label ?? ''

  return (
    <div className="space-y-5 pb-4 lg:pb-16">
      <div className="flex items-center justify-between gap-3">
        <label className="relative inline-flex items-center">
          <span className="sr-only">Date range</span>
          <select value={range} onChange={(e) => onRange(Number(e.target.value) as Range)} className="appearance-none rounded-full border border-line bg-white py-2 pl-4 pr-9 text-sm font-medium shadow-sm focus:border-espresso">
            {RANGES.map((r) => (
              <option key={r.n} value={r.n}>
                {r.label}
              </option>
            ))}
          </select>
          <ChevronsUpDown className="pointer-events-none absolute right-3 size-4 text-ink-soft" aria-hidden />
        </label>
        <div className="flex items-center gap-2 lg:hidden">
          {onRefresh && (
            <button type="button" onClick={onRefresh} className="grid size-10 place-items-center rounded-full border border-line bg-white" aria-label="Refresh">
              <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} aria-hidden />
            </button>
          )}
          <button type="button" onClick={exportCsv} disabled={!data.recent.length} className="grid size-10 place-items-center rounded-full border border-line bg-white disabled:opacity-40" aria-label="Download recent visits (CSV)">
            <Download className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      {isSample && !data.empty && <p className="text-xs text-ink-soft">Sample numbers so you can see the layout.</p>}

      {data.empty ? (
        <EmptyGlobe range={label} />
      ) : (
        <>
          <section aria-label={`Visitors, ${label.toLowerCase()}`} className="rounded-[1.5rem] border border-line bg-white p-5 sm:p-6">
            <div className="grid grid-cols-2 gap-x-6 gap-y-4 sm:flex sm:flex-wrap sm:gap-x-8">
              <Stat label="Visits" dot="bg-espresso" value={loading ? '…' : fmt(n.visits)} change={p && change(n.visits, p.visits)} />
              <Stat label="Page views" dot="bg-[#c9ad8a]" value={loading ? '…' : fmt(n.views)} change={p && change(n.views, p.views)} />
              <Stat label="Pages per visit" value={loading ? '…' : perVisit(n).toFixed(1)} change={p && change(perVisit(n), perVisit(p))} />
              <Stat label="Designs saved" value={loading ? '…' : fmt(n.saved)} change={p && change(n.saved, p.saved)} />
            </div>
            <LineChart series={data.series} hourly={range === 1} />
            {p && <p className="mt-2 text-xs text-ink-soft">Changes compare with the {range === 1 ? 'day before' : `${range} days before`}.</p>}
          </section>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <LiveCard people={people} events={live} />
            <TabbedList title="Places" tabs={[{ label: 'Countries', items: data.countries }, { label: 'Cities', items: data.cities }]} note="Approximate, city level. No IP addresses are stored." />
            <TabbedList title="Pages" tabs={[{ label: 'Top', items: data.pages }, { label: 'Landed on', items: data.landing }, { label: 'Saved designs', items: data.liked, empty: 'No designs saved yet' }]} />
            <TabbedList title="Sources" tabs={[{ label: 'Referrer', items: data.referrers }]} note={<>Share tracked links from <Link to="/studio/marketing#links" className="underline underline-offset-2">Marketing</Link> to see which posts bring visitors.</>} />
            <TabbedList title="Devices" tabs={[{ label: 'Type', items: data.devices }, { label: 'Browser', items: data.browsers }, { label: 'System', items: data.os }, { label: 'Screen', items: data.screens }]} />
            <RecentVisits list={data.recent} />
          </div>
          <p className="text-xs text-ink-soft">Only visitors who accepted the cookie notice are counted. Location is approximate (city level, from the network, never GPS) and the IP address is not stored.</p>
        </>
      )}

      {/* Floating toolbar (desktop) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-30 hidden justify-center lg:flex lg:pl-[5.25rem] xl:pl-64">
        <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-espresso p-1.5 text-ivory shadow-[0_14px_30px_-10px_rgb(69_56_47/0.7)]">
          <span className="flex items-center gap-1.5 rounded-full bg-ivory/12 px-3 py-2 text-sm tabular-nums" title="People on the site in the last 30 minutes">
            <Globe className="size-4" aria-hidden /> {people} <span className="text-ivory/65">live</span>
          </span>
          {onRefresh && (
            <button type="button" onClick={onRefresh} className="grid size-10 place-items-center rounded-full hover:bg-ivory/12" aria-label="Refresh" title="Refresh">
              <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} aria-hidden />
            </button>
          )}
          <button type="button" onClick={exportCsv} disabled={!data.recent.length} className="grid size-10 place-items-center rounded-full hover:bg-ivory/12 disabled:opacity-40" aria-label="Download recent visits (CSV)" title="Download CSV">
            <Download className="size-4" aria-hidden />
          </button>
          <a href="/" target="_blank" rel="noopener" className="grid size-10 place-items-center rounded-full hover:bg-ivory/12" aria-label="Open the website" title="Open the website">
            <ExternalLink className="size-4" aria-hidden />
          </a>
        </div>
      </div>
    </div>
  )
}

const change = (a: number, b: number) => (b === 0 ? (a === 0 ? 0 : 100) : Math.round(((a - b) / b) * 100))

function Stat({ label, value, change: c, dot }: { label: string; value: string; change: number | null; dot?: string }) {
  const up = c != null && c > 0
  const down = c != null && c < 0
  const Icon = up ? ArrowUpRight : down ? ArrowDownRight : Minus
  return (
    <div>
      <p className="flex items-center gap-1.5 text-sm text-ink-soft">
        {label} {dot && <span className={`size-2 rounded-full ${dot}`} aria-hidden />}
      </p>
      <p className="mt-0.5 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
      {c != null && (
        <span className={`mt-1 inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[0.7rem] font-semibold tabular-nums ${up ? 'bg-[#e4ede2] text-[#3c6340]' : down ? 'bg-[#f5e3de] text-[#9a3b2e]' : 'bg-beige/70 text-taupe-ink'}`}>
          <Icon className="size-3" aria-hidden />
          {c > 0 ? '+' : ''}
          {c}%
        </span>
      )}
    </div>
  )
}

/** Smooth path through points (Catmull-Rom converted to cubic Béziers), clamped to the chart floor. */
function smooth(pts: [number, number][], floor: number) {
  if (pts.length < 2) return ''
  let d = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 0; i < pts.length - 1; i++) {
    const [p0, p1, p2, p3] = [pts[i - 1] ?? pts[i], pts[i], pts[i + 1], pts[i + 2] ?? pts[i + 1]]
    const c1y = Math.max(0, Math.min(floor, p1[1] + (p2[1] - p0[1]) / 6))
    const c2y = Math.max(0, Math.min(floor, p2[1] - (p3[1] - p1[1]) / 6))
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${c1y} ${p2[0] - (p3[0] - p1[0]) / 6},${c2y} ${p2[0]},${p2[1]}`
  }
  return d
}

function LineChart({ series, hourly }: { series: { key: string; label: string; visits: number; views: number }[]; hourly: boolean }) {
  const id = useId()
  const [hover, setHover] = useState<number | null>(null)
  const w = 1000
  const h = 260
  const top = 12
  const max = Math.max(1, ...series.map((s) => s.views))
  const n = Math.max(1, series.length - 1)
  const pt = (i: number, v: number): [number, number] => [(i / n) * w, h - (v / max) * (h - top)]
  const views = series.map((s, i) => pt(i, s.views))
  const visits = series.map((s, i) => pt(i, s.visits))
  const nowIdx = hourly ? new Date().getHours() : series.length - 1
  const ticks = hourly ? [0, nowIdx, 23] : [0, Math.round(n / 2), n]
  const a = hover != null ? series[hover] : null
  const pick = (x: number, el: Element) => {
    const r = el.getBoundingClientRect()
    setHover(Math.max(0, Math.min(n, Math.round(((x - r.left) / r.width) * n))))
  }
  return (
    <figure className="mt-6">
      <div className="relative touch-pan-y" onPointerMove={(e) => pick(e.clientX, e.currentTarget)} onPointerDown={(e) => pick(e.clientX, e.currentTarget)} onPointerLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="block h-56 w-full overflow-hidden sm:h-72" role="img" aria-label={`Visits and page views ${hourly ? 'by hour today' : 'by day'}. Highest ${fmt(max)} views.`}>
          <defs>
            <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#45382f" stopOpacity="0.14" />
              <stop offset="1" stopColor="#45382f" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1="0" x2={w} y1={h - f * (h - top)} y2={h - f * (h - top)} stroke="rgb(69 56 47 / 0.07)" vectorEffect="non-scaling-stroke" />
          ))}
          <line x1="0" x2={w} y1={h - 0.5} y2={h - 0.5} stroke="rgb(69 56 47 / 0.14)" vectorEffect="non-scaling-stroke" />
          <path d={smooth(views, h)} fill="none" stroke="#c9ad8a" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          <path d={`${smooth(visits, h)} L${w},${h} L0,${h} Z`} fill={`url(#${id})`} />
          <path d={smooth(visits, h)} fill="none" stroke="#45382f" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          {hourly && <line x1={(nowIdx / n) * w} x2={(nowIdx / n) * w} y1="0" y2={h} stroke="rgb(69 56 47 / 0.25)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
          {hover != null && <line x1={(hover / n) * w} x2={(hover / n) * w} y1="0" y2={h} stroke="rgb(69 56 47 / 0.35)" vectorEffect="non-scaling-stroke" />}
        </svg>
        {hover != null &&
          [views[hover], visits[hover]].map(([x, y], k) => (
            <span key={k} className={`pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white ${k ? 'bg-espresso' : 'bg-[#c9ad8a]'}`} style={{ left: `${(x / w) * 100}%`, top: `${(y / h) * 100}%` }} />
          ))}
        {a && (
          <div className="pointer-events-none absolute top-0 z-10 rounded-xl border border-line bg-white px-3 py-2 text-xs shadow-lg" style={{ left: `clamp(0px, calc(${(hover! / n) * 100}% - 4.5rem), calc(100% - 9rem))` }}>
            <p className="font-medium">{a.label}</p>
            <p className="mt-0.5 flex items-center gap-1.5 tabular-nums">
              <span className="size-2 rounded-full bg-espresso" /> {fmt(a.visits)} visits
            </p>
            <p className="flex items-center gap-1.5 tabular-nums text-ink-soft">
              <span className="size-2 rounded-full bg-[#c9ad8a]" /> {fmt(a.views)} views
            </p>
          </div>
        )}
      </div>
      <div className="relative mt-2 h-6 text-[0.7rem] tabular-nums text-ink-soft">
        {ticks.map((t, k) => (
          <span key={k} className={`absolute top-0 whitespace-nowrap ${k === 0 ? '' : k === ticks.length - 1 ? '-translate-x-full' : '-translate-x-1/2'} ${hourly && k === 1 ? 'rounded-full bg-beige/80 px-2 py-0.5 text-espresso' : ''}`} style={{ left: `${(t / n) * 100}%` }}>
            {hourly && k === 1 ? 'Now' : series[t]?.label}
          </span>
        ))}
      </div>
    </figure>
  )
}

function LiveCard({ people, events }: { people: number; events: VisitEvent[] }) {
  // 30 one-minute columns, oldest on the left.
  const now = Date.now()
  const cols = Array.from({ length: 30 }, (_, i) => events.filter((e) => e.at != null && Math.floor((now - e.at) / 60000) === 29 - i).length)
  const max = Math.max(1, ...cols)
  return (
    <section aria-label="Live" className="rounded-[1.5rem] border border-line bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-lg">
          <span className="font-semibold tabular-nums">
            {people} {people === 1 ? 'person' : 'people'}
          </span>{' '}
          <span className="text-ink-soft">in the last 30 min</span>
        </p>
        <span className="flex items-center gap-1.5 rounded-full bg-ivory px-2.5 py-1 text-xs text-ink-soft">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#5f8a5f] opacity-60 motion-reduce:hidden" />
            <span className="relative inline-flex size-2 rounded-full bg-[#4d7a4f]" />
          </span>
          Live
        </span>
      </div>
      <div className="mt-6 flex h-28 items-end gap-[3px]" role="img" aria-label={`${events.length} page views in the last 30 minutes`}>
        {cols.map((c, i) => (
          <div key={i} className="flex h-full flex-1 items-end justify-center">
            {c ? <div className="w-full max-w-2 rounded-full bg-espresso" style={{ height: `${Math.max(12, (c / max) * 100)}%` }} /> : <div className="size-1.5 rounded-full bg-beige" />}
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[0.7rem] text-ink-soft">
        <span>30 min ago</span>
        <span>Now</span>
      </div>
    </section>
  )
}

function TabbedList({ title, tabs, note }: { title: string; tabs: { label: string; items: Ranked[]; empty?: string }[]; note?: ReactNode }) {
  const [t, setT] = useState(0)
  const tab = tabs[t]
  const max = Math.max(1, ...tab.items.map((i) => i.value))
  const id = useId()
  return (
    <section aria-labelledby={`${id}-h`} className="rounded-[1.5rem] border border-line bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id={`${id}-h`} className="text-lg">
          {title}
        </h2>
        {tabs.length > 1 && (
          <div role="tablist" aria-label={`${title} view`} className="flex flex-wrap gap-x-3 text-sm">
            {tabs.map((x, k) => (
              <button key={x.label} type="button" role="tab" aria-selected={k === t} onClick={() => setT(k)} className={k === t ? 'font-medium text-espresso' : 'text-ink-soft hover:text-espresso'}>
                {x.label}
              </button>
            ))}
          </div>
        )}
      </div>
      {tab.items.length === 0 ? (
        <p className="mt-5 text-sm text-ink-soft">{tab.empty ?? 'Nothing yet for this period.'}</p>
      ) : (
        <ul className="mt-4 space-y-1.5" role="tabpanel">
          {tab.items.map((i) => (
            <li key={i.key} className="relative overflow-hidden rounded-xl">
              <span className="absolute inset-y-0 left-0 rounded-xl bg-beige/55" style={{ width: `${(i.value / max) * 100}%` }} aria-hidden />
              <span className="relative flex items-center justify-between gap-4 px-3 py-2 text-sm">
                <span className="truncate">{i.label}</span>
                <span className="tabular-nums text-ink-soft">{fmt(i.value)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {note && <p className="mt-4 text-xs text-ink-soft">{note}</p>}
    </section>
  )
}

function RecentVisits({ list }: { list: VisitEvent[] }) {
  const when = (e: VisitEvent) => (e.at ? new Date(e.at).toLocaleString('en-KE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : e.day)
  return (
    <section aria-labelledby="rv-h" className="rounded-[1.5rem] border border-line bg-white p-5 sm:p-6">
      <h2 id="rv-h" className="text-lg">
        Recent visits
      </h2>
      {list.length === 0 ? (
        <p className="mt-5 text-sm text-ink-soft">No visits in this period yet.</p>
      ) : (
        <ul className="mt-3 max-h-[22rem] divide-y divide-line overflow-y-auto pr-1" data-lenis-prevent>
          {list.map((e, i) => (
            <li key={i} className="flex items-start justify-between gap-3 py-2.5 text-sm">
              <span className="min-w-0">
                <span className="block truncate font-medium">{[e.city, e.country].filter(Boolean).join(', ') || 'Unknown place'}</span>
                <span className="block truncate text-xs text-ink-soft">
                  {pageName(e.path)} · {cap(e.device)}
                  {e.browser ? ` · ${e.browser}` : ''} · {e.referrer ?? 'Direct'}
                </span>
              </span>
              <span className="shrink-0 text-xs tabular-nums text-ink-soft">{when(e)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Empty state: a soft OpenStreetMap "globe" with a friendly note on top. */
function EmptyGlobe({ range }: { range: string }) {
  const [copied, setCopied] = useState(false)
  const site = typeof location !== 'undefined' ? location.origin : ''
  return (
    <section className="relative grid min-h-[30rem] place-items-center overflow-hidden rounded-[1.5rem] border border-line bg-white px-4 py-10 sm:min-h-[36rem]">
      <div className="studio-globe absolute left-1/2 top-1/2 aspect-square w-[min(36rem,120%)] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full bg-beige/50 shadow-[inset_0_0_60px_rgb(69_56_47/0.12)]" aria-hidden>
        <Suspense fallback={null}>
          <LeafletMap center={{ lat: 4, lng: 25 }} zoom={2} label="World map" className="pointer-events-none h-full w-full" />
        </Suspense>
      </div>
      <div className="relative w-full max-w-sm rounded-[1.5rem] border border-line bg-white/95 p-6 text-center shadow-xl backdrop-blur">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-beige/70">
          <span className="relative flex size-3">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-taupe opacity-60 motion-reduce:hidden" />
            <span className="relative inline-flex size-3 rounded-full bg-espresso" />
          </span>
        </span>
        <h2 className="mt-4 text-xl font-semibold">Waiting for visitors</h2>
        <p className="mt-2 text-sm text-ink-soft">No visits counted for {range.toLowerCase()} yet. Visits appear once someone accepts the cookie notice on the website.</p>
        <button
          type="button"
          onClick={() => void navigator.clipboard?.writeText(site).then(() => setCopied(true), () => {})}
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-ivory px-4 py-2 text-sm font-medium hover:bg-beige/60"
        >
          {copied ? 'Link copied' : 'Copy website link'}
        </button>
        <p className="mt-4 text-sm text-ink-soft">Open the site on your phone, accept the notice and click around, then come back here.</p>
        <a href="/" target="_blank" rel="noopener" className="mt-4 inline-block text-sm underline underline-offset-4">
          Open the website
        </a>
      </div>
    </section>
  )
}
