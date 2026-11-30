import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, CalendarClock, Check, ChevronLeft, ChevronRight, Columns3, GanttChart, List, MapPin, Plus, Search, Wallet, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type DragEvent, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { StudioShell } from '../components/studio/StudioShell'
import { btn, btnDark, card, input, previewJobs, setPreviewJob, StageDots, StagePill, useMoney, Meter } from '../components/studio/projects/shared'
import { firebaseEnabled, getDb } from '../lib/firebase'
import { blankJob, createJob, daysBetween, listJobs, money, saveJob, shortDate, stageIndex, stageProgress, STAGES, starterPayments, starterTasks, taskStats, today, uid, type Job, type JobRow, type StageId } from '../lib/jobs'

type View = 'board' | 'list' | 'timeline'
const VIEW_KEY = 'isoe-projects-view'
const readView = (): View => {
  try {
    const v = localStorage.getItem(VIEW_KEY)
    return v === 'list' || v === 'timeline' ? v : 'board'
  } catch {
    return 'board'
  }
}

/** Client projects: from a won inquiry to handover. */
export default function StudioProjects() {
  return (
    <StudioShell title="Projects" intro="Every client job from site visit to handover: tasks, orders, money and photos in one place." preview={<Projects live={false} />}>
      {() => <Projects live />}
    </StudioShell>
  )
}

function Projects({ live }: { live: boolean }) {
  const { fmt, currency } = useMoney()
  const [rows, setRows] = useState<JobRow[]>(live ? [] : previewJobs())
  const [loading, setLoading] = useState(live)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<View>(readView)
  const [q, setQ] = useState('')
  const [showDone, setShowDone] = useState(false)
  const [params, setParams] = useSearchParams()
  const [creating, setCreating] = useState<Partial<Job> | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setRows(await listJobs())
      setError(null)
    } catch {
      setError('Couldn’t load projects. Check that this account is an admin and the latest database rules are deployed.')
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => {
    if (live) void load()
  }, [live, load])

  // "Start a project" from an inquiry arrives as ?from=<inquiry id>.
  const from = params.get('from')
  useEffect(() => {
    if (params.get('new') === '1') setCreating({})
    if (!from) return
    if (!live || !firebaseEnabled) return setCreating({ inquiryId: from })
    void (async () => {
      try {
        const db = await getDb()
        const { doc, getDoc } = await import('firebase/firestore')
        const s = await getDoc(doc(db, 'inquiries', from))
        const d = s.data() as { name?: string; phone?: string; email?: string; location?: string; propertyType?: string; pin?: { lat: number; lng: number } } | undefined
        setCreating({ inquiryId: from, clientName: d?.name ?? '', clientPhone: d?.phone ?? '', clientEmail: d?.email ?? '', location: d?.location ?? '', propertyType: d?.propertyType ?? '', pin: d?.pin ?? null, title: d ? `${d.propertyType || 'Project'}${d.location ? `, ${d.location}` : ''}` : '' })
      } catch {
        setCreating({ inquiryId: from })
      }
    })()
  }, [from, live, params])

  const changeView = (v: View) => {
    setView(v)
    try {
      localStorage.setItem(VIEW_KEY, v)
    } catch {
      /* fine */
    }
  }

  /** Save one project (optimistic), used by stage moves and task ticks from this page. */
  const update = async (j: JobRow) => {
    setRows((r) => r.map((x) => (x.id === j.id ? j : x)))
    if (!live) return setPreviewJob(j)
    try {
      const { id, ...data } = j
      await saveJob(id, data, currency)
    } catch {
      setError('Couldn’t save that change. Check your connection and try again.')
      void load()
    }
  }
  const moveStage = (j: JobRow, to: StageId) => {
    if (to === j.stage) return
    void update({ ...j, stage: to, stageDates: { ...j.stageDates, [to]: j.stageDates[to] && stageIndex(to) < stageIndex(j.stage) ? j.stageDates[to] : today() } })
  }

  const active = rows.filter((r) => !r.archived)
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase()
    return rows
      .filter((r) => showDone || !r.archived)
      .filter((r) => !t || [r.title, r.clientName, r.location, r.propertyType].join(' ').toLowerCase().includes(t))
      .sort((a, b) => (a.targetDate || '9').localeCompare(b.targetDate || '9'))
  }, [rows, q, showDone])

  const totals = useMemo(() => {
    const m = active.map(money)
    return {
      toCollect: m.reduce((s, x) => s + Math.max(0, x.toCollect), 0),
      overduePay: m.reduce((s, x) => s + x.overdue.length, 0),
      spent: m.reduce((s, x) => s + x.spent, 0),
      budget: active.reduce((s, j) => s + (j.budget || 0), 0),
    }
  }, [active])

  const due = useMemo(() => {
    const limit = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
    return active
      .flatMap((j) => j.tasks.filter((t) => !t.done && t.due && t.due <= limit).map((t) => ({ j, t })))
      .sort((a, b) => a.t.due.localeCompare(b.t.due))
  }, [active])
  const overdueCount = due.filter((d) => d.t.due < today()).length

  return (
    <div className="space-y-6">
      {/* Summary tiles */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Active projects" value={String(active.length)} note={`${active.filter((j) => j.stage === 'installation').length} on site now`} icon={Columns3} />
        <Tile label="Tasks this week" value={String(due.length)} note={overdueCount ? `${overdueCount} overdue` : 'Nothing overdue'} warn={overdueCount > 0} icon={CalendarClock} />
        <Tile label="To collect" value={fmt(totals.toCollect)} note={totals.overduePay ? `${totals.overduePay} payment${totals.overduePay > 1 ? 's' : ''} late` : 'From clients'} warn={totals.overduePay > 0} icon={Wallet} />
        <Tile label="Spent vs budget" value={totals.budget ? `${Math.round((totals.spent / totals.budget) * 100)}%` : '–'} note={`${fmt(totals.spent)} of ${fmt(totals.budget)}`} warn={totals.spent > totals.budget && totals.budget > 0} icon={Wallet} meter={[totals.spent, totals.budget]} />
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-full border border-line bg-white p-1" role="tablist" aria-label="View">
          {(
            [
              ['board', 'Board', Columns3],
              ['list', 'List', List],
              ['timeline', 'Timeline', GanttChart],
            ] as const
          ).map(([v, label, Icon]) => (
            <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => changeView(v)} className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition ${view === v ? 'bg-espresso text-ivory' : 'text-ink-soft hover:text-espresso'}`}>
              <Icon className="size-4" aria-hidden /> <span className="max-sm:sr-only">{label}</span>
            </button>
          ))}
        </div>
        <label className="relative min-w-[10rem] flex-1">
          <span className="sr-only">Search projects</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-taupe" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search client, area…" className={`${input} rounded-full pl-9`} />
        </label>
        <label className="flex items-center gap-2 text-sm text-ink-soft">
          <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} className="size-4 accent-[#45382f]" /> Show finished
        </label>
        <button type="button" className={btnDark} onClick={() => setCreating({})}>
          <Plus className="size-4" aria-hidden /> New project
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-2xl border border-[#e7c3b8] bg-[#fbefeb] px-4 py-3 text-sm text-[#9a3b2e]">
          {error}
        </p>
      )}
      {loading && <p className="text-sm text-ink-soft">Loading projects…</p>}
      {!loading && rows.length === 0 && (
        <div className={`${card} p-8 text-center`}>
          <p className="font-display text-3xl">No projects yet</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">When a client says yes, start a project here or tap “Start project” on their inquiry. You’ll get a ready-made checklist and payment schedule you can change.</p>
          <button type="button" className={`${btnDark} mt-5`} onClick={() => setCreating({})}>
            <Plus className="size-4" aria-hidden /> Start the first project
          </button>
        </div>
      )}

      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          {view === 'board' && <Board rows={shown} onMove={moveStage} />}
          {view === 'list' && <ListView rows={shown} />}
          {view === 'timeline' && <Timeline rows={shown} />}
        </div>
        <DueList items={due} onTick={(j, id) => void update({ ...j, tasks: j.tasks.map((t) => (t.id === id ? { ...t, done: true } : t)) })} />
      </div>

      <AnimatePresence>
        {creating && (
          <NewProject
            initial={creating}
            live={live}
            onClose={() => {
              setCreating(null)
              if (from || params.get('new')) setParams({}, { replace: true })
            }}
            onCreated={(row) => setRows((r) => [...r, row])}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

function Tile({ label, value, note, icon: Icon, warn, meter }: { label: string; value: string; note: string; icon: typeof Wallet; warn?: boolean; meter?: [number, number] }) {
  return (
    <div className={`${card} flex flex-col gap-2 p-4`}>
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-xl bg-ivory text-espresso">
          <Icon className="size-[1.1rem]" strokeWidth={1.75} aria-hidden />
        </span>
        <span className="text-sm text-ink-soft">{label}</span>
      </div>
      <p className="break-words text-xl font-semibold leading-tight tabular-nums sm:text-2xl 2xl:text-3xl">{value}</p>
      {meter && <Meter value={meter[0]} max={meter[1]} />}
      <p className={`flex items-center gap-1 text-xs ${warn ? 'font-medium text-[#9a3b2e]' : 'text-ink-soft'}`}>
        {warn && <AlertTriangle className="size-3.5" aria-hidden />}
        {note}
      </p>
    </div>
  )
}

function ProjectCard({ j, onMove, draggable }: { j: JobRow; onMove?: (j: JobRow, s: StageId) => void; draggable?: boolean }) {
  const { fmt } = useMoney()
  const m = money(j)
  const t = taskStats(j)
  const at = stageIndex(j.stage)
  const left = j.targetDate ? daysBetween(today(), j.targetDate) : null
  return (
    <article
      draggable={draggable}
      onDragStart={(e: DragEvent) => {
        e.dataTransfer.setData('text/job', j.id)
        e.dataTransfer.effectAllowed = 'move'
      }}
      className={`${card} group relative p-4 transition hover:border-espresso ${draggable ? 'cursor-grab active:cursor-grabbing' : ''} ${j.archived ? 'opacity-60' : ''}`}
    >
      <Link to={`/studio/projects/${j.id}`} className="block after:absolute after:inset-0 after:content-['']">
        <h3 className="font-display text-xl leading-tight">{j.title || 'Untitled project'}</h3>
      </Link>
      <p className="mt-1 truncate text-xs text-ink-soft">
        {j.clientName}
        {j.location && (
          <>
            {' · '}
            <MapPin className="inline size-3 align-[-1px]" aria-hidden /> {j.location}
          </>
        )}
      </p>
      <div className="mt-3">
        <StageDots stage={j.stage} />
      </div>
      {t.next && (
        <p className={`mt-3 flex items-start gap-1.5 text-xs ${t.next.due && t.next.due < today() ? 'font-medium text-[#9a3b2e]' : 'text-ink-soft'}`}>
          <CalendarClock className="mt-px size-3.5 shrink-0" aria-hidden />
          <span className="min-w-0">
            {t.next.title}
            {t.next.due && ` · ${shortDate(t.next.due)}`}
          </span>
        </p>
      )}
      <div className="mt-3 space-y-1">
        <div className="flex justify-between text-[0.7rem] text-ink-soft tabular-nums">
          <span>Paid {fmt(m.received)}</span>
          <span>of {fmt(j.price)}</span>
        </div>
        <Meter value={m.received} max={j.price} className="bg-[#5d7a5f]" />
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 text-[0.7rem] text-ink-soft">
        <span>
          {t.done}/{t.total} tasks
        </span>
        {left != null && !j.archived && <span className={left < 0 ? 'font-medium text-[#9a3b2e]' : ''}>{left < 0 ? `${-left} days late` : left === 0 ? 'Due today' : `${left} days left`}</span>}
      </div>
      {onMove && (
        <div className="relative z-10 mt-3 flex gap-2 border-t border-line pt-3">
          <button type="button" className={`${btn} min-h-9 flex-1 px-2 text-xs`} disabled={at === 0} onClick={() => onMove(j, STAGES[at - 1].id)} aria-label={`Move ${j.title} back to ${STAGES[Math.max(0, at - 1)].label}`}>
            <ChevronLeft className="size-4" aria-hidden /> Back
          </button>
          <button type="button" className={`${btn} min-h-9 flex-1 px-2 text-xs`} disabled={at === STAGES.length - 1} onClick={() => onMove(j, STAGES[at + 1].id)} aria-label={`Move ${j.title} on to ${STAGES[Math.min(STAGES.length - 1, at + 1)].label}`}>
            Next <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
      )}
    </article>
  )
}

/** Kanban by stage. Drag between columns on a computer; Back/Next buttons on phones. */
function Board({ rows, onMove }: { rows: JobRow[]; onMove: (j: JobRow, s: StageId) => void }) {
  const [over, setOver] = useState<StageId | null>(null)
  return (
    <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 min-[1800px]:grid min-[1800px]:grid-cols-6 min-[1800px]:overflow-visible" data-lenis-prevent>
      {STAGES.map((s) => {
        const col = rows.filter((r) => r.stage === s.id)
        return (
          <section
            key={s.id}
            aria-label={s.label}
            onDragOver={(e) => {
              e.preventDefault()
              setOver(s.id)
            }}
            onDragLeave={() => setOver(null)}
            onDrop={(e) => {
              setOver(null)
              const j = rows.find((r) => r.id === e.dataTransfer.getData('text/job'))
              if (j) onMove(j, s.id)
            }}
            className={`w-[82vw] max-w-[19rem] shrink-0 snap-start rounded-[1.5rem] p-2 transition-colors sm:w-72 min-[1800px]:w-auto min-[1800px]:max-w-none ${over === s.id ? 'bg-beige/80' : 'bg-beige/35'}`}
          >
            <header className="flex items-baseline justify-between px-2 pb-2 pt-1">
              <h2 className="text-sm font-semibold">{s.label}</h2>
              <span className="text-xs text-ink-soft tabular-nums">{col.length}</span>
            </header>
            <p className="px-2 pb-2 text-[0.7rem] leading-snug text-ink-soft">{s.hint}</p>
            <div className="space-y-2">
              {col.map((j) => (
                <ProjectCard key={j.id} j={j} onMove={onMove} draggable />
              ))}
              {!col.length && <p className="rounded-2xl border border-dashed border-line px-3 py-6 text-center text-xs text-ink-soft">Nothing here</p>}
            </div>
          </section>
        )
      })}
    </div>
  )
}

function ListView({ rows }: { rows: JobRow[] }) {
  const { fmt } = useMoney()
  return (
    <ul className="grid gap-3">
      {rows.map((j) => {
        const m = money(j)
        const t = taskStats(j)
        return (
          <li key={j.id}>
            <Link to={`/studio/projects/${j.id}`} className={`${card} grid gap-3 p-4 transition hover:border-espresso sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center sm:gap-6 ${j.archived ? 'opacity-60' : ''}`}>
              <span className="min-w-0">
                <span className="block truncate font-display text-xl">{j.title || 'Untitled project'}</span>
                <span className="block truncate text-xs text-ink-soft">
                  {j.clientName}
                  {j.location && ` · ${j.location}`}
                </span>
              </span>
              <span className="space-y-1.5">
                <StagePill stage={j.stage} />
                <StageDots stage={j.stage} />
              </span>
              <span className="space-y-1 text-xs text-ink-soft tabular-nums">
                <span className="flex justify-between">
                  <span>Paid</span> <span>{fmt(m.received)} / {fmt(j.price)}</span>
                </span>
                <Meter value={m.received} max={j.price} className="bg-[#5d7a5f]" />
                <span className="flex justify-between">
                  <span>Spent</span> <span>{fmt(m.spent)} / {fmt(j.budget)}</span>
                </span>
                <Meter value={m.spent} max={j.budget} />
              </span>
              <span className={`text-xs ${t.overdue ? 'font-medium text-[#9a3b2e]' : 'text-ink-soft'}`}>
                {t.overdue ? `${t.overdue} overdue` : `${t.done}/${t.total} tasks`}
                <span className="block text-ink-soft">Due {shortDate(j.targetDate) || '–'}</span>
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

/** Gantt-style bars from start to handover date, filled to the current stage, with a "today" line. */
function Timeline({ rows }: { rows: JobRow[] }) {
  const dated = rows.filter((r) => r.startDate && r.targetDate)
  if (!dated.length) return <p className="text-sm text-ink-soft">Add start and handover dates to see projects on the timeline.</p>
  const t = today()
  const min = [...dated.map((r) => r.startDate), t].sort()[0]
  const max = [...dated.map((r) => r.targetDate), t].sort().at(-1)!
  const span = Math.max(1, daysBetween(min, max))
  const x = (d: string) => (daysBetween(min, d) / span) * 100
  // Month ticks
  const months: { label: string; at: number }[] = []
  const c = new Date(`${min.slice(0, 7)}-01T12:00:00Z`)
  while (c.toISOString().slice(0, 10) <= max) {
    const d = c.toISOString().slice(0, 10)
    if (d >= min) months.push({ label: c.toLocaleDateString('en-KE', { month: 'short', timeZone: 'UTC' }), at: x(d) })
    c.setUTCMonth(c.getUTCMonth() + 1)
  }
  return (
    <div className={`${card} p-4 sm:p-6`}>
      <div className="relative ml-0 h-6 border-b border-line text-[0.7rem] text-ink-soft sm:ml-[34%]">
        {months.map((mo) => (
          <span key={mo.label + mo.at} className="absolute top-0 -translate-x-1/2" style={{ left: `${mo.at}%` }}>
            {mo.label}
          </span>
        ))}
      </div>
      <ul className="mt-2 space-y-3">
        {dated.map((j) => {
          const late = j.targetDate < t && !j.archived && j.stage !== 'handover'
          return (
            <li key={j.id} className="grid gap-1 sm:grid-cols-[34%_1fr] sm:items-center">
              <Link to={`/studio/projects/${j.id}`} className="min-w-0 pr-3 hover:underline">
                <span className="block truncate text-sm font-medium">{j.title}</span>
                <span className="block truncate text-[0.7rem] text-ink-soft">
                  {shortDate(j.startDate)} → {shortDate(j.targetDate)}
                </span>
              </Link>
              <div className="relative h-7">
                <div className="absolute inset-y-0 w-px bg-[#b5523b]/60" style={{ left: `${x(t)}%` }} aria-hidden />
                <div className={`absolute inset-y-1 overflow-hidden rounded-full ${late ? 'bg-[#f2d9d1]' : 'bg-beige'}`} style={{ left: `${x(j.startDate)}%`, width: `${Math.max(2, x(j.targetDate) - x(j.startDate))}%` }} title={`${j.title}: ${STAGES[stageIndex(j.stage)].label}`}>
                  <div className={`h-full rounded-full ${late ? 'bg-[#b5523b]' : 'bg-espresso'}`} style={{ width: `${stageProgress(j) * 100}%` }} />
                </div>
              </div>
            </li>
          )
        })}
      </ul>
      <p className="mt-4 flex flex-wrap gap-4 text-[0.7rem] text-ink-soft">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-5 rounded-full bg-espresso" /> Stage progress
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-px bg-[#b5523b]" /> Today
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-5 rounded-full bg-[#b5523b]" /> Past handover date
        </span>
      </p>
    </div>
  )
}

function DueList({ items, onTick }: { items: { j: JobRow; t: JobRow['tasks'][number] }[]; onTick: (j: JobRow, taskId: string) => void }) {
  const t = today()
  return (
    <section aria-labelledby="due-t" className={`${card} h-fit p-5`}>
      <h2 id="due-t" className="font-display text-2xl leading-none">
        Due this week
      </h2>
      <p className="mt-1 text-xs text-ink-soft">Across all projects. Tick when done.</p>
      {!items.length && <p className="mt-4 text-sm text-ink-soft">Nothing due. Nice.</p>}
      <ul className="mt-3 divide-y divide-line">
        {items.slice(0, 12).map(({ j, t: task }) => (
          <li key={j.id + task.id} className="flex items-start gap-3 py-2.5">
            <button type="button" onClick={() => onTick(j, task.id)} className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border border-taupe text-transparent transition hover:bg-espresso hover:text-ivory" aria-label={`Mark “${task.title}” done`}>
              <Check className="size-3.5" aria-hidden />
            </button>
            <Link to={`/studio/projects/${j.id}#tasks`} className="min-w-0 flex-1">
              <span className="block text-sm leading-snug">{task.title}</span>
              <span className={`block text-[0.7rem] ${task.due < t ? 'font-medium text-[#9a3b2e]' : 'text-ink-soft'}`}>
                {task.due < t ? 'Overdue · ' : task.due === t ? 'Today · ' : ''}
                {shortDate(task.due)} · {j.title}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function NewProject({ initial, live, onClose, onCreated }: { initial: Partial<Job>; live: boolean; onClose: () => void; onCreated: (j: JobRow) => void }) {
  const navigate = useNavigate()
  const [d, setD] = useState<Job>(() => blankJob(initial))
  const [checklist, setChecklist] = useState(true)
  const [schedule, setSchedule] = useState(true)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => setD((x) => ({ ...x, ...initial })), [initial])
  const up = <K extends keyof Job>(k: K, v: Job[K]) => setD((x) => ({ ...x, [k]: v }))
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [onClose])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!d.title.trim() || !d.clientName.trim()) return setErr('Add a project name and the client’s name.')
    setBusy(true)
    const job: Job = {
      ...d,
      title: d.title.trim(),
      clientName: d.clientName.trim(),
      stageDates: { 'site-visit': d.startDate },
      tasks: checklist ? starterTasks(d.startDate) : [],
      payments: schedule && d.price > 0 ? starterPayments(d.price, d.startDate) : [],
    }
    try {
      const id = live ? await createJob(job) : `j${uid()}`
      const row = { ...job, id }
      if (!live) setPreviewJob(row)
      onCreated(row)
      navigate(`/studio/projects/${id}`)
    } catch {
      setErr('Couldn’t create the project. Check your connection and that the latest rules are deployed.')
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid items-end sm:place-items-center sm:p-6">
      <motion.button type="button" aria-label="Close" className="absolute inset-0 bg-espresso/40" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
      <motion.form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="np-t"
        data-lenis-prevent
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        className="relative max-h-[92svh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:max-w-2xl sm:rounded-3xl sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="np-t" className="font-display text-3xl">
              New project
            </h2>
            <p className="mt-1 text-sm text-ink-soft">{initial.inquiryId ? 'Filled in from the inquiry. Check and adjust.' : 'Only the name and client are needed. Add the rest later.'}</p>
          </div>
          <button type="button" onClick={onClose} className="grid size-10 shrink-0 place-items-center rounded-full bg-ivory" aria-label="Close">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <F label="Project name" span>
            <input className={input} value={d.title} onChange={(e) => up('title', e.target.value)} placeholder="e.g. Kilimani apartment living room" maxLength={120} required autoFocus />
          </F>
          <F label="Client name">
            <input className={input} value={d.clientName} onChange={(e) => up('clientName', e.target.value)} maxLength={120} required autoComplete="off" />
          </F>
          <F label="Client phone">
            <input className={input} type="tel" value={d.clientPhone} onChange={(e) => up('clientPhone', e.target.value)} maxLength={40} autoComplete="off" />
          </F>
          <F label="Location">
            <input className={input} value={d.location} onChange={(e) => up('location', e.target.value)} placeholder="Area, estate or building" maxLength={200} />
          </F>
          <F label="Property">
            <input className={input} value={d.propertyType} onChange={(e) => up('propertyType', e.target.value)} placeholder="Apartment, house, office…" maxLength={60} />
          </F>
          <F label="Start date">
            <input className={input} type="date" value={d.startDate} onChange={(e) => up('startDate', e.target.value)} required />
          </F>
          <F label="Handover date (target)">
            <input className={input} type="date" value={d.targetDate} min={d.startDate} onChange={(e) => up('targetDate', e.target.value)} />
          </F>
          <F label="Client price (contract value)">
            <input className={`${input} tabular-nums`} type="number" inputMode="numeric" min={0} value={d.price || ''} onChange={(e) => up('price', Number(e.target.value) || 0)} />
          </F>
          <F label="Cost budget (what you’ll spend)">
            <input className={`${input} tabular-nums`} type="number" inputMode="numeric" min={0} value={d.budget || ''} onChange={(e) => up('budget', Number(e.target.value) || 0)} />
          </F>
        </div>
        <div className="mt-5 space-y-2 rounded-2xl bg-ivory p-4 text-sm">
          <label className="flex items-start gap-3">
            <input type="checkbox" checked={checklist} onChange={(e) => setChecklist(e.target.checked)} className="mt-0.5 size-4 accent-[#45382f]" />
            <span>
              Add the starter checklist <span className="text-ink-soft">(11 tasks from measuring to handover, with due dates)</span>
            </span>
          </label>
          <label className="flex items-start gap-3">
            <input type="checkbox" checked={schedule} onChange={(e) => setSchedule(e.target.checked)} className="mt-0.5 size-4 accent-[#45382f]" />
            <span>
              Add a payment schedule <span className="text-ink-soft">(50% deposit, 40% before installation, 10% on handover)</span>
            </span>
          </label>
        </div>
        {err && (
          <p role="alert" className="mt-4 text-sm text-[#9a3b2e]">
            {err}
          </p>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button type="button" className={btn} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={btnDark} disabled={busy}>
            {busy ? 'Creating…' : 'Create project'}
          </button>
        </div>
      </motion.form>
    </div>
  )
}

function F({ label, span, children }: { label: string; span?: boolean; children: React.ReactNode }) {
  return (
    <label className={`block ${span ? 'sm:col-span-2' : ''}`}>
      <span className="mb-1.5 block text-xs font-medium text-ink-soft">{label}</span>
      {children}
    </label>
  )
}
