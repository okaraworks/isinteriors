import { CalendarCheck, ChevronRight, Download, Images, Inbox, ListChecks, Mail, Quote, Rocket, SlidersHorizontal, Sparkles, Users, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { AreaChart, Bar, Columns, Ring, Sparkline } from '../components/studio/charts'
import { StudioShell } from '../components/studio/StudioShell'
import { ProjectsCard } from '../components/studio/projects/ProjectsCard'
import { setupChecklist } from '../content/checklist'
import { loadContent, useContent } from '../content/store'
import { playbook } from '../data/marketingPlaybook'
import { getDb } from '../lib/firebase'
import { dayList, sampleData } from '../lib/statsAggregate'
import { downloadCsv, getOne, recent } from '../lib/studioData'

type Day = { day: string; views: number; visitors: number; inquiries: number }
type FeedItem = { id: string; kind: 'inquiry' | 'subscriber' | 'mood'; title: string; meta: string; chip?: string; when: Date | null; to: string }
interface Numbers {
  newInquiries: number
  inquiries30: number
  replied30: number
  booked30: number
  subscribers: number
  playbookDone: number
  /** Last 14 days, oldest first. */
  days: Day[]
  /** Inquiry creation dates in the last 28 days, for the weekly columns. */
  inquiryDays: string[]
  feed: FeedItem[]
}

const DAYS = 14
const playbookTotal = playbook.reduce((n, g) => n + g.items.length, 0)
const fmt = (n: number) => new Intl.NumberFormat('en-KE').format(n)
const isoDay = (d: Date) => d.toISOString().slice(0, 10)
const typeLabel = (t: string) => (t === 'site-visit' ? 'Site visit' : 'Consultation')
const STATUS: Record<string, string> = { new: 'New', contacted: 'Contacted', scheduled: 'Booked', closed: 'Closed' }

function sample(): Numbers {
  const s = sampleData(DAYS)
  const byDay = new Map(dayList(DAYS).map((d) => [d, { day: d, views: 0, visitors: 0, inquiries: 0 }]))
  for (const e of s.events) {
    const d = byDay.get(e.day)
    if (d && e.type === 'pageview') {
      d.views++
      if (e.newVisitor) d.visitors++
    }
  }
  for (const q of s.inquiries) {
    const d = byDay.get(q.day)
    if (d) d.inquiries++
  }
  const ago = (h: number) => new Date(Date.now() - h * 3600000)
  return {
    newInquiries: 3,
    inquiries30: 11,
    replied30: 8,
    booked30: 4,
    subscribers: 27,
    playbookDone: 6,
    days: [...byDay.values()],
    inquiryDays: s.inquiries.map((q) => q.day).concat(dayList(28).filter((_, i) => i % 5 === 0)),
    feed: [
      { id: '1', kind: 'inquiry', title: 'Sample client', meta: 'Site visit · Kilimani', chip: 'New', when: ago(2), to: '/studio/inquiries' },
      { id: '2', kind: 'subscriber', title: 'New newsletter subscriber', meta: 'From Instagram', when: ago(7), to: '/studio/marketing#newsletter' },
      { id: '3', kind: 'mood', title: 'AI mood image created', meta: 'Warm minimal living room', when: ago(20), to: '/studio/mood-images' },
      { id: '4', kind: 'inquiry', title: 'Sample client', meta: 'Consultation · Karen', chip: 'Booked', when: ago(30), to: '/studio/inquiries' },
      { id: '5', kind: 'inquiry', title: 'Sample client', meta: 'Site visit · Runda', chip: 'Contacted', when: ago(52), to: '/studio/inquiries' },
    ],
  }
}

/** Studio home: the numbers that matter, what needs a reply, and what happened lately. */
export default function StudioOverview() {
  const preview = useMemo(() => sample(), [])
  return (
    <StudioShell title={greeting()} intro="Here’s what needs attention today." preview={<Overview data={preview} />}>
      {() => <LiveOverview />}
    </StudioShell>
  )
}

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

function LiveOverview() {
  const [data, setData] = useState<Numbers | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    void loadContent(true)
    void (async () => {
      try {
        const db = await getDb()
        const { collection, getCountFromServer, getDocs, limit, orderBy, query, where } = await import('firebase/firestore')
        const count = (q: Parameters<typeof getCountFromServer>[0]) => getCountFromServer(q).then((s) => s.data().count)
        const events = collection(db, 'events')
        const days = dayList(DAYS)
        // Per-day counts use only equality filters, so no extra indexes are needed and each costs about one read.
        const perDay = Promise.all(
          days.map(async (day) => {
            const [views, visitors] = await Promise.all([
              count(query(events, where('day', '==', day), where('type', '==', 'pageview'))),
              count(query(events, where('day', '==', day), where('type', '==', 'pageview'), where('newVisitor', '==', true))),
            ])
            return { day, views, visitors, inquiries: 0 }
          }),
        )
        const [newInquiries, subscribers, inquiries, progress, series, subs, moods] = await Promise.all([
          count(query(collection(db, 'inquiries'), where('status', '==', 'new'))),
          count(collection(db, 'subscribers')),
          recent<{ name: string; type: string; location: string; status: string }>('inquiries', 30, 300),
          getOne<{ done?: Record<string, boolean> }>('studio', 'marketing'),
          perDay,
          recent<{ name?: string; source?: string }>('subscribers', 30, 5).catch(() => []),
          getDocs(query(collection(db, 'moodImages'), orderBy('createdAt', 'desc'), limit(3)))
            .then((s) => s.docs.map((d) => ({ id: d.id, ...(d.data() as { prompt?: string; createdAt?: { toDate: () => Date } }) })))
            .catch(() => []),
        ])
        const byDay = new Map(series.map((d) => [d.day, d]))
        for (const q of inquiries) {
          const d = q.created && byDay.get(isoDay(q.created))
          if (d) d.inquiries++
        }
        const feed: FeedItem[] = [
          ...inquiries.slice(0, 8).map((q) => ({ id: `i${q.id}`, kind: 'inquiry' as const, title: q.name || 'New inquiry', meta: `${typeLabel(q.type)}${q.location ? ` · ${q.location}` : ''}`, chip: STATUS[q.status] ?? q.status, when: q.created, to: '/studio/inquiries' })),
          ...subs.map((s) => ({ id: `s${s.id}`, kind: 'subscriber' as const, title: s.name ? `${s.name} subscribed` : 'New newsletter subscriber', meta: s.source ? `From ${s.source}` : 'Newsletter', when: s.created, to: '/studio/marketing#newsletter' })),
          ...moods.map((m) => ({ id: `m${m.id}`, kind: 'mood' as const, title: 'AI mood image created', meta: m.prompt || 'Mood board', when: m.createdAt?.toDate?.() ?? null, to: '/studio/mood-images' })),
        ]
          .sort((a, b) => (b.when?.getTime() ?? 0) - (a.when?.getTime() ?? 0))
          .slice(0, 8)
        setData({
          newInquiries,
          inquiries30: inquiries.length,
          replied30: inquiries.filter((q) => q.status !== 'new').length,
          booked30: inquiries.filter((q) => q.status === 'scheduled' || q.status === 'closed').length,
          subscribers,
          playbookDone: Object.values(progress?.done ?? {}).filter(Boolean).length,
          days: series,
          inquiryDays: inquiries.map((q) => (q.created ? isoDay(q.created) : '')).filter(Boolean),
          feed,
        })
      } catch {
        setError(true)
      }
    })()
  }, [])
  if (error) return <p className="text-sm text-[#9a3b2e]">Couldn’t load the numbers. Check that the latest database rules are deployed.</p>
  return <Overview data={data} />
}

const card = 'rounded-[1.5rem] border border-line bg-white'

function Overview({ data }: { data: Numbers | null }) {
  const content = useContent()
  const setup = setupChecklist(content).filter((i) => !i.optional)
  const setupDone = setup.filter((i) => i.done).length
  const realProjects = content.projects.filter((p) => !p.sample).length
  const reviews = content.testimonials.length
  const v = (n: number | undefined) => (data ? fmt(n ?? 0) : '…')
  const inq = data?.inquiries30 ?? 0

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_22rem] xl:gap-6">
      <div className="min-w-0 space-y-5 xl:space-y-6">
        <DateStrip days={data?.days.slice(-7) ?? null} />

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] xl:gap-6">
          {/* Hero: inquiries waiting for a reply */}
          <Link to="/studio/inquiries" className={`${card} flex items-center justify-between gap-4 p-5 transition hover:border-espresso sm:p-7`}>
            <div className="min-w-0">
              <p className="flex items-baseline gap-1">
                <span className="text-6xl font-semibold leading-none tracking-tight tabular-nums sm:text-7xl">{v(data?.newInquiries)}</span>
                <span className="text-lg text-ink-soft tabular-nums">/{v(inq)}</span>
              </p>
              <p className="mt-2 text-sm text-ink-soft">Waiting for a reply</p>
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-ivory px-3 py-1 text-xs font-medium">
                <CalendarCheck className="size-3.5" aria-hidden /> {v(data?.booked30)} booked this month
              </p>
            </div>
            <Ring value={inq ? (data?.replied30 ?? 0) / inq : 0} size={116} stroke={10}>
              <span className="grid justify-items-center text-center">
                <Inbox className="size-6" strokeWidth={1.75} aria-hidden />
                <span className="mt-0.5 text-[0.7rem] text-ink-soft tabular-nums">{inq ? Math.round(((data?.replied30 ?? 0) / inq) * 100) : 0}% replied</span>
              </span>
            </Ring>
          </Link>

          {/* Three ring cards */}
          <div className="grid grid-cols-3 gap-3">
            <RingCard to="/studio/inquiries" value={data?.booked30} total={inq} label="Visits booked" color="text-bronze" icon={CalendarCheck} />
            <RingCard to="/studio/content#setup" value={setupDone} total={setup.length} label="Site setup" color="text-taupe" icon={ListChecks} />
            <RingCard to="/studio/marketing#playbook" value={data?.playbookDone} total={playbookTotal} label="Playbook" color="text-espresso" icon={Rocket} />
          </div>
        </div>

        {/* Stat tiles with sparklines */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile to="/studio/stats" label="Visitors" value={data ? fmt(sum(data.days, 'visitors')) : '…'} note={`last ${DAYS} days`} points={data?.days.map((d) => d.visitors)} icon={Users} />
          <StatTile to="/studio/stats" label="Page views" value={data ? fmt(sum(data.days, 'views')) : '…'} note={`last ${DAYS} days`} points={data?.days.map((d) => d.views)} icon={Sparkles} />
          <StatTile to="/studio/inquiries" label="Inquiries" value={v(inq)} note="last 30 days" points={data?.days.map((d) => d.inquiries)} icon={Inbox} />
          <StatTile to="/studio/marketing#newsletter" label="Subscribers" value={v(data?.subscribers)} note="newsletter list" icon={Mail} />
        </div>

        {/* Dark analytics cards */}
        <div className="grid gap-5 lg:grid-cols-2 xl:gap-6">
          <VisitorsCard days={data?.days ?? null} />
          <InquiriesCard dates={data?.inquiryDays ?? null} />
        </div>
      </div>

      {/* Right rail: activity + milestones */}
      <div className="min-w-0 space-y-5 xl:space-y-6">
        <ProjectsCard />
        <section aria-labelledby="act-t" className={`${card} p-5 sm:p-6`}>
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 id="act-t" className="font-display text-3xl leading-none">
                Activity
              </h2>
              <p className="mt-1 text-xs text-ink-soft">Latest from the website</p>
            </div>
            <Link to="/studio/inquiries" className="text-sm text-ink-soft hover:text-espresso">
              See all
            </Link>
          </div>
          {data && data.newInquiries > 0 && (
            <Link to="/studio/inquiries" className="mt-4 flex items-center gap-3 rounded-2xl border border-line px-4 py-3 text-sm hover:border-espresso">
              <span className="grid size-7 place-items-center rounded-full bg-[#b5523b] text-xs font-bold text-white tabular-nums">{data.newInquiries}</span>
              <span className="flex-1 font-medium uppercase tracking-[0.14em] text-[0.72rem]">To reply</span>
              <ChevronRight className="size-4 text-taupe" aria-hidden />
            </Link>
          )}
          <Feed items={data?.feed ?? null} />
        </section>

        <section aria-labelledby="ms-t" className={`${card} p-5 sm:p-6`}>
          <h2 id="ms-t" className="font-display text-3xl leading-none">
            Milestones
          </h2>
          <p className="mt-1 text-xs text-ink-soft">Small goals that win more clients</p>
          <div className="mt-5 grid grid-cols-3 gap-3 text-center">
            <Milestone to="/studio/content#projects" icon={Images} label="Projects" value={realProjects} goal={nextGoal(realProjects, [1, 3, 6, 12])} />
            <Milestone to="/studio/content#testimonials" icon={Quote} label="Reviews" value={reviews} goal={nextGoal(reviews, [1, 3, 5, 10])} />
            <Milestone to="/studio/marketing#newsletter" icon={Mail} label="Subscribers" value={data?.subscribers ?? 0} goal={nextGoal(data?.subscribers ?? 0, [10, 25, 50, 100, 250, 500])} />
          </div>
        </section>

        <Link to="/studio/marketing#levers" className={`${card} flex items-center gap-4 p-5 transition hover:border-espresso`}>
          <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${content.marketing.announcement.active ? 'bg-espresso text-ivory' : 'bg-beige/70 text-espresso'}`}>
            <Sparkles className="size-5" strokeWidth={1.75} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium">Site banner is {content.marketing.announcement.active ? 'on' : 'off'}</span>
            <span className="block truncate text-xs text-ink-soft">{content.marketing.announcement.active ? content.marketing.announcement.text : 'Add an offer or news to the top of every page'}</span>
          </span>
          <ChevronRight className="size-4 text-taupe" aria-hidden />
        </Link>
      </div>
    </div>
  )
}

const sum = (days: Day[], k: 'views' | 'visitors' | 'inquiries') => days.reduce((s, d) => s + d[k], 0)
const nextGoal = (n: number, steps: number[]) => steps.find((s) => s > n) ?? steps[steps.length - 1]

/** Cal-style week strip: one ring per day, filled by that day's visitors. Tap a day for its numbers. */
function DateStrip({ days }: { days: Day[] | null }) {
  const [sel, setSel] = useState<number | null>(null)
  const list = days ?? dayList(7).map((day) => ({ day, views: 0, visitors: 0, inquiries: 0 }))
  const i = sel ?? list.length - 1
  const max = Math.max(1, ...list.map((d) => d.visitors))
  const d = list[i]
  const date = (s: string, o: Intl.DateTimeFormatOptions) => new Date(`${s}T12:00:00Z`).toLocaleDateString('en-KE', { ...o, timeZone: 'UTC' })
  return (
    <section aria-label="This week" className={`${card} p-3 sm:p-4`}>
      <div className="grid grid-cols-7 gap-1" role="tablist" aria-label="Pick a day">
        {list.map((x, k) => (
          <button
            key={x.day}
            type="button"
            role="tab"
            aria-selected={k === i}
            onClick={() => setSel(k)}
            className={`flex flex-col items-center gap-1.5 rounded-2xl py-2 text-xs transition-colors ${k === i ? 'bg-ivory text-espresso shadow-sm ring-1 ring-line' : 'text-ink-soft hover:bg-ivory/60'}`}
          >
            <span>{date(x.day, { weekday: 'short' })}</span>
            <Ring value={days ? x.visitors / max : 0} size={40} stroke={3} dashed={!days || x.visitors === 0} className={x.inquiries ? 'text-bronze' : 'text-espresso'}>
              <span className="text-sm font-semibold tabular-nums text-espresso">{date(x.day, { day: 'numeric' })}</span>
            </Ring>
          </button>
        ))}
      </div>
      <p className="mt-3 px-1 text-center text-xs text-ink-soft" aria-live="polite">
        {days ? (
          <>
            <span className="font-medium text-espresso">{i === list.length - 1 ? 'Today' : date(d.day, { weekday: 'long', day: 'numeric', month: 'short' })}</span>
            {' · '}
            {fmt(d.visitors)} visitors · {fmt(d.views)} views · {d.inquiries} {d.inquiries === 1 ? 'inquiry' : 'inquiries'}
          </>
        ) : (
          'Loading this week…'
        )}
      </p>
    </section>
  )
}

function RingCard({ to, value, total, label, color, icon: Icon }: { to: string; value: number | undefined; total: number; label: string; color: string; icon: LucideIcon }) {
  const n = value ?? 0
  return (
    <Link to={to} className={`${card} flex flex-col justify-between gap-3 p-3 transition hover:border-espresso sm:p-4`}>
      <div>
        <p className="tabular-nums">
          <span className="text-xl font-semibold">{value == null ? '…' : n}</span>
          <span className="text-xs text-ink-soft">/{total}</span>
        </p>
        <p className="text-xs leading-tight text-ink-soft">{label}</p>
      </div>
      <div className="flex justify-center">
        <Ring value={total ? n / total : 0} size={64} stroke={6} className={color}>
          <Icon className={`size-5 ${color}`} strokeWidth={1.75} aria-hidden />
        </Ring>
      </div>
    </Link>
  )
}

function StatTile({ to, label, value, note, points, icon: Icon }: { to: string; label: string; value: string; note: string; points?: number[]; icon: LucideIcon }) {
  return (
    <Link to={to} className={`${card} flex flex-col gap-3 p-4 transition hover:border-espresso`}>
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-xl bg-ivory text-espresso">
          <Icon className="size-[1.1rem]" strokeWidth={1.75} aria-hidden />
        </span>
        <span className="text-sm text-ink-soft">{label}</span>
      </div>
      <div>
        <p className="text-3xl font-semibold leading-none tracking-tight tabular-nums">{value}</p>
        <p className="mt-1 text-xs text-ink-soft">{note}</p>
      </div>
      {points ? <Sparkline points={points} /> : <div className="h-9" />}
    </Link>
  )
}

function DarkCard({ title, to, value, sub, actions, children }: { title: string; to: string; value: string; sub: string; actions: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-[1.75rem] bg-espresso p-5 text-ivory shadow-[0_20px_40px_-24px_rgb(69_56_47/0.8)] sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <Link to={to} className="group inline-flex items-center gap-1 text-lg">
          {title} <ChevronRight className="size-4 opacity-70 transition group-hover:translate-x-0.5" aria-hidden />
        </Link>
        <div className="flex gap-2">{actions}</div>
      </div>
      <p className="mt-1 text-5xl font-semibold leading-none tracking-tight tabular-nums">{value}</p>
      <p className="mt-1.5 text-sm text-ivory/65">{sub}</p>
      {children}
    </section>
  )
}

const iconBtn = 'grid size-10 place-items-center rounded-full bg-ivory/12 text-ivory transition hover:bg-ivory/20'

function VisitorsCard({ days }: { days: Day[] | null }) {
  const [range, setRange] = useState<7 | 14>(14)
  const list = (days ?? []).slice(-range)
  const views = sum(list, 'views')
  return (
    <DarkCard
      title="Visitors"
      to="/studio/stats"
      value={days ? fmt(sum(list, 'visitors')) : '…'}
      sub={`${fmt(views)} page views · last ${range} days`}
      actions={
        <>
          <button type="button" className={iconBtn} onClick={() => setRange((r) => (r === 14 ? 7 : 14))} aria-label={`Show last ${range === 14 ? 7 : 14} days`} title={`Show last ${range === 14 ? 7 : 14} days`}>
            <SlidersHorizontal className="size-[1.1rem]" aria-hidden />
          </button>
          <button type="button" className={iconBtn} disabled={!days} onClick={() => downloadCsv(`isoe-visitors-${isoDay(new Date())}.csv`, [['Day', 'Visitors', 'Page views', 'Inquiries'], ...list.map((d) => [d.day, d.visitors, d.views, d.inquiries])])} aria-label="Download as a spreadsheet (CSV)" title="Download CSV">
            <Download className="size-[1.1rem]" aria-hidden />
          </button>
        </>
      }
    >
      {days ? <AreaChart days={list.map((d) => ({ day: d.day, value: d.visitors }))} unit="visitors" /> : <div className="mt-4 h-40" />}
    </DarkCard>
  )
}

function InquiriesCard({ dates }: { dates: string[] | null }) {
  // Four weeks, oldest first, ending today.
  const weeks = dayList(28)
  const buckets = [0, 1, 2, 3].map((w) => {
    const span = weeks.slice(w * 7, w * 7 + 7)
    const fmtD = (s: string) => new Date(`${s}T12:00:00Z`).toLocaleDateString('en-KE', { day: 'numeric', timeZone: 'UTC' })
    return { label: w === 3 ? 'This wk' : `${fmtD(span[0])}–${fmtD(span[6])}`, value: (dates ?? []).filter((d) => d >= span[0] && d <= span[6]).length, from: span[0], to: span[6] }
  })
  const total = buckets.reduce((s, b) => s + b.value, 0)
  return (
    <DarkCard
      title="Inquiries"
      to="/studio/inquiries"
      value={dates ? fmt(total) : '…'}
      sub="Site visits and consultations · last 4 weeks"
      actions={
        <>
          <Link to="/studio/inquiries" className={iconBtn} aria-label="Open inquiries" title="Open inquiries">
            <Inbox className="size-[1.1rem]" aria-hidden />
          </Link>
          <button type="button" className={iconBtn} disabled={!dates} onClick={() => downloadCsv(`isoe-inquiries-weekly-${isoDay(new Date())}.csv`, [['Week from', 'Week to', 'Inquiries'], ...buckets.map((b) => [b.from, b.to, b.value])])} aria-label="Download as a spreadsheet (CSV)" title="Download CSV">
            <Download className="size-[1.1rem]" aria-hidden />
          </button>
        </>
      }
    >
      {dates ? <Columns buckets={buckets} unit="inquiries" /> : <div className="mt-4 h-40" />}
    </DarkCard>
  )
}

const FEED_ICON: Record<FeedItem['kind'], LucideIcon> = { inquiry: Inbox, subscriber: Mail, mood: Sparkles }

function ago(d: Date | null) {
  if (!d) return ''
  const m = Math.round((Date.now() - d.getTime()) / 60000)
  if (m < 60) return `${Math.max(1, m)}m ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}h ago`
  const days = Math.round(h / 24)
  return days < 7 ? `${days}d ago` : d.toLocaleDateString('en-KE', { day: 'numeric', month: 'short' })
}

function Feed({ items }: { items: FeedItem[] | null }) {
  if (items && items.length === 0) return <p className="mt-5 text-sm text-ink-soft">All quiet for now. New inquiries, subscribers and mood images will show here.</p>
  return (
    <ol className="mt-4 space-y-1">
      {(items ?? Array.from({ length: 4 }, (_, i) => ({ id: String(i) }) as FeedItem)).map((f) => {
        const Icon = FEED_ICON[f.kind] ?? Inbox
        return (
          <li key={f.id}>
            {items ? (
              <Link to={f.to} className="-mx-2 flex items-start gap-3 rounded-2xl px-2 py-2.5 hover:bg-ivory">
                <span className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-full ${f.chip === 'New' ? 'bg-espresso text-ivory' : 'bg-beige/70 text-espresso'}`}>
                  <Icon className="size-4" strokeWidth={1.75} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-medium">{f.title}</span>
                    <span className="shrink-0 text-[0.7rem] text-ink-soft tabular-nums">{ago(f.when)}</span>
                  </span>
                  <span className="mt-0.5 flex items-center gap-2 text-xs text-ink-soft">
                    {f.chip && <span className={`rounded-full border px-2 py-px text-[0.68rem] font-medium ${f.chip === 'New' ? 'border-[#b5523b]/40 text-[#9a3b2e]' : 'border-line text-espresso'}`}>{f.chip}</span>}
                    <span className="truncate">{f.meta}</span>
                  </span>
                </span>
              </Link>
            ) : (
              <div className="flex items-center gap-3 py-2.5" aria-hidden>
                <span className="size-9 animate-pulse rounded-full bg-beige/60" />
                <span className="h-3 flex-1 animate-pulse rounded-full bg-beige/60" />
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
}

function Milestone({ to, icon: Icon, label, value, goal }: { to: string; icon: LucideIcon; label: string; value: number; goal: number }) {
  const done = value >= goal
  return (
    <Link to={to} className="group flex flex-col items-center gap-2 rounded-2xl px-1 py-2 hover:bg-ivory">
      <span className="text-xs font-medium">{label}</span>
      <span className={`relative grid size-14 place-items-center rounded-2xl ${value > 0 ? 'bg-espresso text-ivory' : 'bg-beige/60 text-taupe'}`}>
        <Icon className="size-6" strokeWidth={1.75} aria-hidden />
        <span className="absolute -bottom-2 rounded-full border border-line bg-white px-1.5 text-[0.65rem] font-semibold text-espresso tabular-nums">{value}</span>
      </span>
      <div className="mt-1 w-full px-1">
        <Bar value={value / goal} className={done ? 'bg-bronze' : 'bg-espresso'} />
      </div>
      <span className="text-xs tabular-nums text-ink-soft">
        <span className="text-espresso">{value}</span>/{goal}
      </span>
    </Link>
  )
}
