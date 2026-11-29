import { useEffect, useMemo, useState } from 'react'
import { RankList } from '../components/studio/StatsDashboard'
import { StudioShell } from '../components/studio/StudioShell'
import { concepts } from '../data/concepts'
import { getDb } from '../lib/firebase'
import { dayList, type Ranked } from '../lib/statsAggregate'
import { downloadCsv } from '../lib/studioData'

interface VisitEvent {
  type: string
  path: string
  design: string | null
  device: string
  referrer: string | null
  newVisitor: boolean
  day: string
  browser?: string | null
  os?: string | null
  screen?: string | null
  country?: string | null
  region?: string | null
  city?: string | null
}

const RANGES = [7, 30, 90] as const
const designName = (s: string) => concepts.find((c) => c.slug === s)?.name ?? s

function rank(list: (string | null | undefined)[], top = 8, label: (k: string) => string = (k) => k): Ranked[] {
  const m = new Map<string, number>()
  for (const k of list) if (k) m.set(k, (m.get(k) ?? 0) + 1)
  return [...m.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, top)
    .map(([key, value]) => ({ key, label: label(key), value }))
}

function sample(): VisitEvent[] {
  const pick = <T,>(a: T[], i: number) => a[i % a.length]
  const cities: [string, string, string][] = [
    ['Kenya', 'Nairobi County', 'Nairobi'],
    ['Kenya', 'Nairobi County', 'Nairobi'],
    ['Kenya', 'Mombasa County', 'Mombasa'],
    ['Kenya', 'Kiambu County', 'Ruiru'],
    ['United Kingdom', 'England', 'London'],
    ['United Arab Emirates', 'Dubai', 'Dubai'],
  ]
  const days = dayList(30)
  return Array.from({ length: 240 }, (_, i) => {
    const [country, region, city] = pick(cities, (i * 7) % 11)
    return {
      type: i % 9 === 0 ? 'like' : 'pageview',
      path: pick(['/', '/designs', '/projects', '/book-a-site-visit', '/services'], i),
      design: i % 9 === 0 ? pick(concepts, i).slug : null,
      device: pick(['mobile', 'mobile', 'desktop', 'tablet'], i),
      referrer: pick([null, 'instagram.com', 'google.com', null, 'wa.me'], i),
      newVisitor: i % 3 === 0,
      day: pick(days, i * 5),
      browser: pick(['Chrome', 'Safari', 'Chrome', 'Samsung Internet', 'Edge'], i),
      os: pick(['Android', 'iOS', 'Android', 'Windows', 'macOS'], i),
      screen: pick(['390x844', '412x915', '1920x1080', '1440x900', '360x800'], i),
      country,
      region,
      city,
    }
  })
}

export default function StudioVisitors() {
  return (
    <StudioShell title="Visitors" preview={<Visitors events={sample()} sampleData />}>
      {() => <LiveVisitors />}
    </StudioShell>
  )
}

function LiveVisitors() {
  const [range, setRange] = useState<(typeof RANGES)[number]>(30)
  const [events, setEvents] = useState<VisitEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let off = false
    setLoading(true)
    void (async () => {
      try {
        const db = await getDb()
        const { collection, getDocs, query, where } = await import('firebase/firestore')
        const snap = await getDocs(query(collection(db, 'events'), where('day', '>=', dayList(range)[0])))
        if (!off) {
          setEvents(snap.docs.map((d) => d.data() as VisitEvent))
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
  }, [range])
  return (
    <>
      {error && (
        <p role="alert" className="mb-6 text-sm text-[#9a3b2e]">
          {error}
        </p>
      )}
      <Visitors events={events} range={range} onRange={setRange} loading={loading} />
    </>
  )
}

function Visitors({ events, range = 30, onRange, loading, sampleData }: { events: VisitEvent[]; range?: number; onRange?: (r: (typeof RANGES)[number]) => void; loading?: boolean; sampleData?: boolean }) {
  const data = useMemo(() => {
    const views = events.filter((e) => e.type === 'pageview')
    // Device details and location are recorded on the first page of each visit.
    const visits = views.filter((e) => e.browser || e.country)
    const likes = events.filter((e) => e.type === 'like' && e.design)
    return {
      views: views.length,
      visits: visits.length,
      countries: rank(visits.map((e) => e.country)),
      cities: rank(visits.map((e) => (e.city ? `${e.city}${e.country ? `, ${e.country}` : ''}` : null))),
      devices: rank(views.map((e) => e.device)),
      browsers: rank(visits.map((e) => e.browser)),
      os: rank(visits.map((e) => e.os)),
      screens: rank(visits.map((e) => e.screen), 6),
      liked: rank(likes.map((e) => e.design), 8, designName),
      likeCount: likes.length,
      recent: [...visits].sort((a, b) => b.day.localeCompare(a.day)).slice(0, 40),
    }
  }, [events])

  const exportCsv = () => {
    const cols = ['day', 'path', 'device', 'browser', 'os', 'screen', 'city', 'region', 'country', 'referrer', 'newVisitor'] as const
    downloadCsv(`isoe-visits-${new Date().toISOString().slice(0, 10)}.csv`, [[...cols], ...data.recent.map((e) => cols.map((c) => e[c] ?? ''))])
  }

  return (
    <div className="space-y-8">
      {sampleData && <p className="border border-dashed border-taupe px-5 py-4 text-sm text-ink-soft">Sample numbers so you can see the layout.</p>}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-2xl text-sm text-ink-soft">
          Only visitors who accepted the cookie notice are counted. Location is approximate (city level, from the network, never GPS) and the IP address is not stored.
        </p>
        {onRange && (
          <div className="flex gap-2" role="group" aria-label="Date range">
            {RANGES.map((r) => (
              <button key={r} type="button" aria-pressed={r === range} onClick={() => onRange(r)} className={`border px-3 py-1.5 text-xs ${r === range ? 'border-espresso bg-espresso text-ivory' : 'border-line'}`}>
                {r} days
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ['Visits', data.visits],
          ['Page views', data.views],
          ['Designs saved', data.likeCount],
        ].map(([k, v]) => (
          <div key={k} className="border border-line bg-white p-5">
            <p className="eyebrow">{k}</p>
            <p className="mt-2 font-display text-4xl tabular-nums">{loading ? '…' : v}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <RankList title="Countries" items={data.countries} />
        <RankList title="Cities" items={data.cities} />
        <RankList title="Most-saved designs" items={data.liked} empty="No designs saved yet" />
        <RankList title="Devices" items={data.devices} />
        <RankList title="Browsers" items={data.browsers} />
        <RankList title="Operating systems" items={data.os} />
        <RankList title="Screen sizes" items={data.screens} />
      </div>
      <section className="border border-line bg-white p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4">
          <h3 className="eyebrow !text-espresso">Recent visits</h3>
          <button type="button" onClick={exportCsv} disabled={!data.recent.length} className="border border-line px-3 py-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.16em] disabled:opacity-35">
            Export CSV
          </button>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="text-ink-soft">
              <tr>
                {['Day', 'Landed on', 'Where', 'Device', 'Browser', 'From'].map((h) => (
                  <th key={h} className="py-2 pr-4 font-normal">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.recent.map((e, i) => (
                <tr key={i}>
                  <td className="py-2 pr-4 tabular-nums">{e.day}</td>
                  <td className="py-2 pr-4">{e.path}</td>
                  <td className="py-2 pr-4">{[e.city, e.country].filter(Boolean).join(', ') || '—'}</td>
                  <td className="py-2 pr-4">
                    {e.device}
                    {e.screen ? ` · ${e.screen}` : ''}
                  </td>
                  <td className="py-2 pr-4">{[e.browser, e.os].filter(Boolean).join(' on ') || '—'}</td>
                  <td className="py-2 pr-4">{e.referrer ?? 'Direct'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data.recent.length && <p className="py-6 text-sm text-ink-soft">{loading ? 'Loading…' : 'No visits recorded in this period yet.'}</p>}
        </div>
      </section>
    </div>
  )
}
