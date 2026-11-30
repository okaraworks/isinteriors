import { Archive, ArrowLeft, Camera, Check, CircleDollarSign, ClipboardList, Copy, ExternalLink, Eye, Link2, MapPin, MessageCircle, Package, Phone, Plus, Trash2, Upload, X } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { StudioShell } from '../components/studio/StudioShell'
import { btn, btnDark, card, input, Meter, previewJobs, removePreviewJob, setPreviewJob, StagePill, StageStepper, useMoney } from '../components/studio/projects/shared'
import { cloudinaryUploadsEnabled, uploadMedia } from '../lib/cloudinary'
import { clientLink, COST_CATEGORIES, deleteClientView, deleteJob, getJob, longDate, money, newToken, ORDER_STATUSES, PAY_METHODS, saveJob, shortDate, stageIndex, stageLabel, STAGES, taskStats, today, uid, type Job, type JobRow, type OrderStatus, type StageId } from '../lib/jobs'
import { copyText, listAll } from '../lib/studioData'

const LocationPicker = lazy(() => import('../components/forms/LocationPicker').then((m) => ({ default: m.LocationPicker })))

const TABS = [
  { id: 'overview', label: 'Overview', icon: ClipboardList },
  { id: 'tasks', label: 'Tasks', icon: Check },
  { id: 'money', label: 'Money', icon: CircleDollarSign },
  { id: 'orders', label: 'Orders', icon: Package },
  { id: 'photos', label: 'Photos', icon: Camera },
  { id: 'client', label: 'Client link', icon: Link2 },
] as const
type Tab = (typeof TABS)[number]['id']

export default function StudioProject() {
  return (
    <StudioShell title="Project" preview={<ProjectPage live={false} />}>
      {() => <ProjectPage live />}
    </StudioShell>
  )
}

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

function ProjectPage({ live }: { live: boolean }) {
  const { id = '' } = useParams()
  const { hash } = useLocation()
  const navigate = useNavigate()
  const { currency } = useMoney()
  const [job, setJob] = useState<JobRow | null>(live ? null : (previewJobs().find((j) => j.id === id) ?? previewJobs()[0]))
  const [missing, setMissing] = useState(false)
  const [save, setSave] = useState<SaveState>('idle')
  const tab: Tab = (TABS.find((t) => `#${t.id}` === hash)?.id ?? 'overview') as Tab
  const dirty = useRef(false)
  const sharedToken = useRef(job?.share.token ?? '')

  useEffect(() => {
    if (!live) return
    void getJob(id)
      .then((j) => {
        if (!j) return setMissing(true)
        sharedToken.current = j.share.token
        setJob(j)
      })
      .catch(() => setMissing(true))
  }, [id, live])

  /** Every change goes through here and is saved a moment later (one write per burst of edits). */
  const change = useCallback((fn: (j: JobRow) => JobRow) => {
    dirty.current = true
    setJob((j) => (j ? fn(j) : j))
  }, [])

  const persist = useCallback(
    async (j: JobRow) => {
      setSave('saving')
      try {
        const { id: jid, ...data } = j
        if (live) {
          await saveJob(jid, data, currency)
          // A new client link replaces the old one: remove the old page so that link stops working.
          if (sharedToken.current && sharedToken.current !== j.share.token) await deleteClientView(sharedToken.current).catch(() => undefined)
        } else setPreviewJob(j)
        sharedToken.current = j.share.token
        setSave('saved')
      } catch {
        setSave('error')
      }
    },
    [live, currency],
  )
  useEffect(() => {
    if (!job || !dirty.current) return
    const t = setTimeout(() => {
      dirty.current = false
      void persist(job)
    }, 700)
    return () => clearTimeout(t)
  }, [job, persist])
  // Don't lose the last edit if the page is closed straight after it.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current) e.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])

  if (missing)
    return (
      <div className={`${card} p-8 text-center`}>
        <p className="font-display text-3xl">Project not found</p>
        <Link to="/studio/projects" className={`${btn} mt-4`}>
          Back to projects
        </Link>
      </div>
    )
  if (!job) return <p className="text-sm text-ink-soft">Loading project…</p>

  const setStage = (s: StageId) => change((j) => ({ ...j, stage: s, stageDates: { ...j.stageDates, [s]: stageIndex(s) <= stageIndex(j.stage) && j.stageDates[s] ? j.stageDates[s] : today() } }))
  const remove = async () => {
    if (!window.confirm(`Delete “${job.title}” and everything in it? This can’t be undone.`)) return
    if (live) await deleteJob(job.id, job)
    else removePreviewJob(job.id)
    navigate('/studio/projects')
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/studio/projects" className="inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-espresso">
          <ArrowLeft className="size-4" aria-hidden /> All projects
        </Link>
        <SaveBadge state={save} onRetry={() => void persist(job)} />
      </div>
      <section className={`${card} p-5 sm:p-7`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <StagePill stage={job.stage} />
              {job.archived && <span className="rounded-full bg-beige px-2.5 py-1 text-[0.7rem] font-medium">Finished</span>}
              {job.share.on && <span className="rounded-full bg-[#e3ecdf] px-2.5 py-1 text-[0.7rem] font-medium text-[#34503a]">Shared with client</span>}
            </div>
            <h2 className="mt-2 font-display text-3xl leading-tight sm:text-4xl">{job.title}</h2>
            <p className="mt-1 text-sm text-ink-soft">
              {job.clientName}
              {job.location && ` · ${job.location}`}
              {job.targetDate && ` · Handover ${longDate(job.targetDate)}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {job.clientPhone && (
              <a href={`tel:${job.clientPhone.replace(/\s/g, '')}`} className={btn}>
                <Phone className="size-4" aria-hidden /> Call
              </a>
            )}
            {job.clientPhone && (
              <a href={`https://wa.me/${job.clientPhone.replace(/\D/g, '').replace(/^0/, '254')}`} target="_blank" rel="noopener noreferrer" className={btn}>
                <MessageCircle className="size-4" aria-hidden /> WhatsApp
              </a>
            )}
          </div>
        </div>
        <div className="mt-5">
          <p className="mb-2 text-xs text-ink-soft">Tap a stage to move the project</p>
          <StageStepper stage={job.stage} dates={job.stageDates} onPick={setStage} />
        </div>
      </section>

      {/* Tabs */}
      <nav aria-label="Project sections" className="sticky top-0 z-20 -mx-4 overflow-x-auto bg-ivory/90 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0" data-lenis-prevent>
        <ul className="flex gap-1.5">
          {TABS.map((t) => (
            <li key={t.id}>
              <Link to={{ hash: t.id === 'overview' ? '' : t.id }} replace aria-current={tab === t.id ? 'page' : undefined} className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-medium transition ${tab === t.id ? 'bg-espresso text-ivory' : 'bg-white text-ink-soft ring-1 ring-line hover:text-espresso'}`}>
                <t.icon className="size-4" aria-hidden /> {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {tab === 'overview' && <Overview job={job} change={change} onDelete={() => void remove()} />}
      {tab === 'tasks' && <Tasks job={job} change={change} />}
      {tab === 'money' && <Money job={job} change={change} />}
      {tab === 'orders' && <Orders job={job} change={change} live={live} />}
      {tab === 'photos' && <Photos job={job} change={change} />}
      {tab === 'client' && <ClientLink job={job} change={change} />}
    </div>
  )
}

type Props = { job: JobRow; change: (fn: (j: JobRow) => JobRow) => void }

function SaveBadge({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  if (state === 'error')
    return (
      <button type="button" onClick={onRetry} role="alert" className="rounded-full bg-[#fbefeb] px-3 py-1.5 text-xs font-medium text-[#9a3b2e]">
        Couldn’t save. Tap to retry
      </button>
    )
  return (
    <span role="status" className="text-xs text-ink-soft">
      {state === 'saving' ? 'Saving…' : state === 'saved' ? 'All changes saved' : 'Changes save automatically'}
    </span>
  )
}

function Panel({ title, intro, action, children, id }: { title: string; intro?: ReactNode; action?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section id={id} className={`${card} p-5 sm:p-6`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-display text-2xl leading-none">{title}</h3>
          {intro && <p className="mt-1.5 text-xs text-ink-soft">{intro}</p>}
        </div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}

function F({ label, children, span }: { label: string; children: ReactNode; span?: boolean }) {
  return (
    <label className={`block ${span ? 'sm:col-span-2' : ''}`}>
      <span className="mb-1.5 block text-xs font-medium text-ink-soft">{label}</span>
      {children}
    </label>
  )
}

const del = 'grid size-9 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-[#fbefeb] hover:text-[#9a3b2e]'

// ─── Overview ─────────────────────────────────────────────────────────

function Overview({ job, change, onDelete }: Props & { onDelete: () => void }) {
  const { fmt } = useMoney()
  const m = money(job)
  const t = taskStats(job)
  const [note, setNote] = useState('')
  const [shareNote, setShareNote] = useState(true)
  const up = <K extends keyof Job>(k: K, v: Job[K]) => change((j) => ({ ...j, [k]: v }))
  const addUpdate = () => {
    if (!note.trim()) return
    change((j) => ({ ...j, updates: [{ id: uid(), date: today(), text: note.trim().slice(0, 2000), share: shareNote }, ...j.updates] }))
    setNote('')
  }
  const next = job.tasks.filter((x) => !x.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9')).slice(0, 5)

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="min-w-0 space-y-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Num label="Client has paid" value={fmt(m.received)} note={`of ${fmt(job.price)}`} meter={[m.received, job.price]} tone="bg-[#5d7a5f]" to="#money" />
          <Num label="Spent so far" value={fmt(m.spent)} note={`of ${fmt(job.budget)} budget`} meter={[m.spent, job.budget]} warn={job.budget > 0 && m.spent > job.budget} to="#money" />
          <Num label="Expected profit" value={fmt(m.margin)} note={job.price ? `${Math.round((m.margin / job.price) * 100)}% of price` : 'Add a price'} warn={m.margin < 0} to="#money" />
          <Num label="Tasks" value={`${t.done}/${t.total}`} note={t.overdue ? `${t.overdue} overdue` : 'None overdue'} meter={[t.done, t.total]} warn={t.overdue > 0} to="#tasks" />
        </div>

        <Panel title="Next up" intro="The next open tasks by due date" action={<Link to={{ hash: 'tasks' }} className="text-sm text-ink-soft hover:text-espresso">All tasks</Link>}>
          {!next.length && <p className="text-sm text-ink-soft">No open tasks.</p>}
          <ul className="divide-y divide-line">
            {next.map((x) => (
              <li key={x.id} className="flex items-center gap-3 py-2.5">
                <Tick done={false} onClick={() => change((j) => ({ ...j, tasks: j.tasks.map((y) => (y.id === x.id ? { ...y, done: true } : y)) }))} label={x.title} />
                <span className="min-w-0 flex-1 text-sm">{x.title}</span>
                <span className={`shrink-0 text-xs ${x.due && x.due < today() ? 'font-medium text-[#9a3b2e]' : 'text-ink-soft'}`}>{shortDate(x.due)}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Updates" intro="A diary of the job. Shared updates appear on the client’s progress page.">
          <div className="space-y-2">
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={2000} placeholder="e.g. Kitchen units delivered, fitting starts Monday." className={`${input} resize-y`} />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-sm text-ink-soft">
                <input type="checkbox" checked={shareNote} onChange={(e) => setShareNote(e.target.checked)} className="size-4 accent-[#45382f]" /> Show to client
              </label>
              <button type="button" className={btnDark} onClick={addUpdate} disabled={!note.trim()}>
                Post update
              </button>
            </div>
          </div>
          <ul className="mt-4 space-y-3">
            {job.updates.map((u) => (
              <li key={u.id} className="rounded-2xl bg-ivory p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs text-ink-soft">
                  <span>{longDate(u.date)}</span>
                  <span className="flex items-center gap-1">
                    <button type="button" onClick={() => change((j) => ({ ...j, updates: j.updates.map((y) => (y.id === u.id ? { ...y, share: !y.share } : y)) }))} className={`rounded-full px-2 py-0.5 ${u.share ? 'bg-[#e3ecdf] text-[#34503a]' : 'bg-beige'}`} aria-pressed={u.share}>
                      {u.share ? 'Client sees this' : 'Studio only'}
                    </button>
                    <button type="button" className={del} onClick={() => change((j) => ({ ...j, updates: j.updates.filter((y) => y.id !== u.id) }))} aria-label="Delete update">
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-sm">{u.text}</p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="min-w-0 space-y-5">
        <Panel title="Details">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
            <F label="Project name">
              <input className={input} value={job.title} onChange={(e) => up('title', e.target.value)} maxLength={120} />
            </F>
            <F label="Client name">
              <input className={input} value={job.clientName} onChange={(e) => up('clientName', e.target.value)} maxLength={120} />
            </F>
            <F label="Client phone">
              <input className={input} type="tel" value={job.clientPhone} onChange={(e) => up('clientPhone', e.target.value)} maxLength={40} />
            </F>
            <F label="Client email">
              <input className={input} type="email" value={job.clientEmail} onChange={(e) => up('clientEmail', e.target.value)} maxLength={160} />
            </F>
            <F label="Property">
              <input className={input} value={job.propertyType} onChange={(e) => up('propertyType', e.target.value)} maxLength={60} />
            </F>
            <F label="Location">
              <input className={input} value={job.location} onChange={(e) => up('location', e.target.value)} maxLength={200} />
            </F>
            <F label="Start date">
              <input className={input} type="date" value={job.startDate} onChange={(e) => up('startDate', e.target.value)} />
            </F>
            <F label="Handover date">
              <input className={input} type="date" value={job.targetDate} onChange={(e) => up('targetDate', e.target.value)} />
            </F>
            <F label="Client price">
              <input className={`${input} tabular-nums`} type="number" inputMode="numeric" min={0} value={job.price || ''} onChange={(e) => up('price', Number(e.target.value) || 0)} />
            </F>
            <F label="Cost budget">
              <input className={`${input} tabular-nums`} type="number" inputMode="numeric" min={0} value={job.budget || ''} onChange={(e) => up('budget', Number(e.target.value) || 0)} />
            </F>
          </div>
          <div className="mt-4">
            <Suspense fallback={null}>
              <LocationPicker value={job.pin} onChange={(p) => up('pin', p)} />
            </Suspense>
            {job.pin && (
              <a href={`https://www.openstreetmap.org/?mlat=${job.pin.lat}&mlon=${job.pin.lng}#map=17/${job.pin.lat}/${job.pin.lng}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-espresso">
                <MapPin className="size-4" aria-hidden /> Directions on OpenStreetMap <ExternalLink className="size-3.5" aria-hidden />
              </a>
            )}
          </div>
          <div className="mt-4">
            <F label="Private notes (never shown to the client)">
              <textarea className={`${input} resize-y`} rows={4} value={job.notes} onChange={(e) => up('notes', e.target.value.slice(0, 8000))} />
            </F>
          </div>
          {job.inquiryId && (
            <p className="mt-3 text-xs text-ink-soft">
              Started from an <Link to="/studio/inquiries" className="underline">inquiry</Link>.
            </p>
          )}
        </Panel>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn} onClick={() => change((j) => ({ ...j, archived: !j.archived }))}>
            <Archive className="size-4" aria-hidden /> {job.archived ? 'Reopen project' : 'Mark as finished'}
          </button>
          <button type="button" className={`${btn} text-[#9a3b2e]`} onClick={onDelete}>
            <Trash2 className="size-4" aria-hidden /> Delete
          </button>
        </div>
      </div>
    </div>
  )
}

function Num({ label, value, note, meter, warn, tone, to }: { label: string; value: string; note: string; meter?: [number, number]; warn?: boolean; tone?: string; to: string }) {
  return (
    <Link to={{ hash: to.slice(1) }} className={`${card} flex flex-col gap-2 p-4 transition hover:border-espresso`}>
      <span className="text-xs text-ink-soft">{label}</span>
      <span className="break-words text-lg font-semibold leading-tight tabular-nums 2xl:text-2xl">{value}</span>
      {meter && <Meter value={meter[0]} max={meter[1]} className={tone} />}
      <span className={`text-xs ${warn ? 'font-medium text-[#9a3b2e]' : 'text-ink-soft'}`}>{note}</span>
    </Link>
  )
}

function Tick({ done, onClick, label }: { done: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={done} aria-label={`${done ? 'Reopen' : 'Done:'} ${label}`} className={`grid size-7 shrink-0 place-items-center rounded-full border transition ${done ? 'border-espresso bg-espresso text-ivory' : 'border-taupe text-transparent hover:bg-beige hover:text-espresso'}`}>
      <Check className="size-4" aria-hidden />
    </button>
  )
}

// ─── Tasks ────────────────────────────────────────────────────────────

function Tasks({ job, change }: Props) {
  const [title, setTitle] = useState('')
  const [due, setDue] = useState(today())
  const [stage, setStage] = useState<StageId>(job.stage)
  const [hideDone, setHideDone] = useState(false)
  const add = () => {
    if (!title.trim()) return
    change((j) => ({ ...j, tasks: [...j.tasks, { id: uid(), title: title.trim().slice(0, 200), due, stage, done: false, who: '' }] }))
    setTitle('')
  }
  const patch = (id: string, p: Partial<JobRow['tasks'][number]>) => change((j) => ({ ...j, tasks: j.tasks.map((t) => (t.id === id ? { ...t, ...p } : t)) }))
  const t0 = today()
  return (
    <div className="space-y-5">
      <Panel title="Add a task">
        <form
          className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_10rem_auto] sm:items-end"
          onSubmit={(e) => {
            e.preventDefault()
            add()
          }}
        >
          <F label="Task">
            <input className={input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Confirm tile delivery" maxLength={200} />
          </F>
          <F label="Due">
            <input className={input} type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          </F>
          <F label="Stage">
            <select className={input} value={stage} onChange={(e) => setStage(e.target.value as StageId)}>
              {STAGES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </F>
          <button type="submit" className={btnDark} disabled={!title.trim()}>
            <Plus className="size-4" aria-hidden /> Add
          </button>
        </form>
      </Panel>
      <label className="flex items-center gap-2 text-sm text-ink-soft">
        <input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} className="size-4 accent-[#45382f]" /> Hide finished tasks
      </label>
      <div className="grid gap-4 lg:grid-cols-2">
        {STAGES.map((s) => {
          const list = job.tasks.filter((t) => t.stage === s.id && (!hideDone || !t.done)).sort((a, b) => Number(a.done) - Number(b.done) || (a.due || '9').localeCompare(b.due || '9'))
          const all = job.tasks.filter((t) => t.stage === s.id)
          return (
            <Panel key={s.id} title={s.label} intro={`${all.filter((t) => t.done).length} of ${all.length} done · ${s.hint}`}>
              {!list.length && <p className="text-sm text-ink-soft">No tasks.</p>}
              <ul className="divide-y divide-line">
                {list.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 py-2">
                    <Tick done={t.done} onClick={() => patch(t.id, { done: !t.done })} label={t.title} />
                    <input value={t.title} onChange={(e) => patch(t.id, { title: e.target.value.slice(0, 200) })} className={`min-w-0 flex-1 rounded-lg bg-transparent px-1 py-1 text-sm outline-none focus:bg-ivory ${t.done ? 'text-ink-soft line-through' : ''}`} aria-label="Task" />
                    <input type="date" value={t.due} onChange={(e) => patch(t.id, { due: e.target.value })} className={`w-[8.5rem] shrink-0 rounded-lg bg-transparent px-1 py-1 text-xs outline-none focus:bg-ivory ${!t.done && t.due && t.due < t0 ? 'font-semibold text-[#9a3b2e]' : 'text-ink-soft'}`} aria-label="Due date" />
                    <button type="button" className={del} onClick={() => change((j) => ({ ...j, tasks: j.tasks.filter((x) => x.id !== t.id) }))} aria-label={`Delete ${t.title}`}>
                      <X className="size-4" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            </Panel>
          )
        })}
      </div>
    </div>
  )
}

// ─── Money ────────────────────────────────────────────────────────────

function Money({ job, change }: Props) {
  const { fmt } = useMoney()
  const m = money(job)
  const t0 = today()
  const [pay, setPay] = useState({ label: '', amount: 0, due: t0 })
  const [cost, setCost] = useState({ label: '', amount: 0, category: COST_CATEGORIES[0], date: t0 })
  const patchPay = (id: string, p: Partial<JobRow['payments'][number]>) => change((j) => ({ ...j, payments: j.payments.map((x) => (x.id === id ? { ...x, ...p } : x)) }))
  const rows: [string, number, string][] = [
    ['Supplier orders (ordered, paid or delivered)', m.committed, 'bg-espresso'],
    ['Other costs (labour, transport…)', m.costs, 'bg-taupe'],
  ]
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Panel title="Budget vs spend" intro="What the job costs the studio, against the budget you set.">
        <div className="flex items-end justify-between gap-3">
          <p>
            <span className="text-3xl font-semibold tabular-nums">{fmt(m.spent)}</span>
            <span className="text-sm text-ink-soft"> of {fmt(job.budget)}</span>
          </p>
          <p className={`text-sm font-medium ${m.left < 0 ? 'text-[#9a3b2e]' : 'text-[#34503a]'}`}>{m.left < 0 ? `${fmt(-m.left)} over` : `${fmt(m.left)} left`}</p>
        </div>
        {/* Stacked bar: orders + costs against the budget */}
        <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-beige/80" aria-hidden>
          {rows.map(([k, v, c]) => (
            <div key={k} className={c} style={{ width: `${Math.min(100, (v / Math.max(job.budget, m.spent, 1)) * 100)}%` }} />
          ))}
        </div>
        <dl className="mt-3 space-y-1.5 text-sm">
          {rows.map(([k, v, c]) => (
            <div key={k} className="flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2 text-ink-soft">
                <span className={`size-2.5 rounded-full ${c}`} /> {k}
              </dt>
              <dd className="tabular-nums">{fmt(v)}</dd>
            </div>
          ))}
          {m.quoted > 0 && (
            <div className="flex items-center justify-between gap-3 text-ink-soft">
              <dt>Quotes not yet ordered</dt>
              <dd className="tabular-nums">{fmt(m.quoted)}</dd>
            </div>
          )}
          <div className="flex items-center justify-between gap-3 border-t border-line pt-2 font-medium">
            <dt>Expected profit (price − spend)</dt>
            <dd className={`tabular-nums ${m.margin < 0 ? 'text-[#9a3b2e]' : ''}`}>{fmt(m.margin)}</dd>
          </div>
        </dl>
      </Panel>

      <Panel title="Client payments" intro={`${fmt(m.received)} received of ${fmt(job.price)} · ${fmt(Math.max(0, m.toCollect))} to collect`}>
        <Meter value={m.received} max={job.price} className="bg-[#5d7a5f]" />
        <ul className="mt-3 divide-y divide-line">
          {job.payments.map((p) => {
            const late = !p.paidOn && p.due && p.due < t0
            return (
              <li key={p.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-3">
                <Tick done={!!p.paidOn} onClick={() => patchPay(p.id, { paidOn: p.paidOn ? '' : t0, method: p.method || PAY_METHODS[0] })} label={p.label} />
                <div className="min-w-0">
                  <input value={p.label} onChange={(e) => patchPay(p.id, { label: e.target.value.slice(0, 120) })} className="w-full rounded-lg bg-transparent px-1 text-sm font-medium outline-none focus:bg-ivory" aria-label="Payment" />
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 px-1 text-xs text-ink-soft">
                    {p.paidOn ? (
                      <>
                        <span className="text-[#34503a]">Paid {shortDate(p.paidOn)}</span>
                        <select value={p.method} onChange={(e) => patchPay(p.id, { method: e.target.value })} className="rounded bg-transparent outline-none" aria-label="Paid by">
                          {PAY_METHODS.map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                      </>
                    ) : (
                      <label className={late ? 'font-semibold text-[#9a3b2e]' : ''}>
                        {late ? 'Late · due ' : 'Due '}
                        <input type="date" value={p.due} onChange={(e) => patchPay(p.id, { due: e.target.value })} className="bg-transparent outline-none" />
                      </label>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <input type="number" inputMode="numeric" min={0} value={p.amount || ''} onChange={(e) => patchPay(p.id, { amount: Number(e.target.value) || 0 })} className="w-28 rounded-lg bg-transparent px-1 text-right text-sm tabular-nums outline-none focus:bg-ivory" aria-label="Amount" />
                  <button type="button" className={del} onClick={() => change((j) => ({ ...j, payments: j.payments.filter((x) => x.id !== p.id) }))} aria-label={`Delete ${p.label}`}>
                    <X className="size-4" aria-hidden />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
        <form
          className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_8rem_9.5rem_auto]"
          onSubmit={(e) => {
            e.preventDefault()
            if (!pay.label.trim()) return
            change((j) => ({ ...j, payments: [...j.payments, { id: uid(), label: pay.label.trim(), amount: pay.amount, due: pay.due, paidOn: '', method: '' }] }))
            setPay({ label: '', amount: 0, due: t0 })
          }}
        >
          <input className={`${input} col-span-2 sm:col-span-1`} placeholder="Milestone, e.g. Variation 1" value={pay.label} onChange={(e) => setPay({ ...pay, label: e.target.value })} maxLength={120} aria-label="New payment name" />
          <input className={`${input} tabular-nums`} type="number" inputMode="numeric" min={0} placeholder="Amount" value={pay.amount || ''} onChange={(e) => setPay({ ...pay, amount: Number(e.target.value) || 0 })} aria-label="Amount" />
          <input className={input} type="date" value={pay.due} onChange={(e) => setPay({ ...pay, due: e.target.value })} aria-label="Due date" />
          <button type="submit" className={`${btn} col-span-2 sm:col-span-1`} disabled={!pay.label.trim()}>
            <Plus className="size-4" aria-hidden /> Add
          </button>
        </form>
      </Panel>

      <Panel title="Other costs" intro="Labour, transport and anything not ordered from a supplier." id="costs">
        <ul className="divide-y divide-line">
          {job.costs.map((c) => (
            <li key={c.id} className="flex items-center gap-3 py-2.5 text-sm">
              <span className="min-w-0 flex-1">
                <span className="block truncate">{c.label}</span>
                <span className="block text-xs text-ink-soft">
                  {c.category} · {shortDate(c.date)}
                </span>
              </span>
              <span className="tabular-nums">{fmt(c.amount)}</span>
              <button type="button" className={del} onClick={() => change((j) => ({ ...j, costs: j.costs.filter((x) => x.id !== c.id) }))} aria-label={`Delete ${c.label}`}>
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <form
          className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_8rem_8.5rem_auto]"
          onSubmit={(e) => {
            e.preventDefault()
            if (!cost.label.trim() || !cost.amount) return
            change((j) => ({ ...j, costs: [{ id: uid(), ...cost, label: cost.label.trim() }, ...j.costs] }))
            setCost({ ...cost, label: '', amount: 0 })
          }}
        >
          <input className={`${input} col-span-2 sm:col-span-1`} placeholder="What, e.g. Fundi team week 2" value={cost.label} onChange={(e) => setCost({ ...cost, label: e.target.value })} maxLength={120} aria-label="Cost" />
          <input className={`${input} tabular-nums`} type="number" inputMode="numeric" min={0} placeholder="Amount" value={cost.amount || ''} onChange={(e) => setCost({ ...cost, amount: Number(e.target.value) || 0 })} aria-label="Amount" />
          <select className={input} value={cost.category} onChange={(e) => setCost({ ...cost, category: e.target.value })} aria-label="Category">
            {COST_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <button type="submit" className={`${btn} col-span-2 sm:col-span-1`} disabled={!cost.label.trim() || !cost.amount}>
            <Plus className="size-4" aria-hidden /> Add
          </button>
        </form>
      </Panel>
    </div>
  )
}

// ─── Orders ───────────────────────────────────────────────────────────

type SupplierLite = { id: string; name: string; category: string; phone?: string; whatsapp?: string; leadTime?: string }
const SAMPLE_SUPPLIERS: SupplierLite[] = [
  { id: 's1', name: 'Example Joinery Workshop', category: 'Joinery & carpentry', leadTime: '3–4 weeks' },
  { id: 's2', name: 'Example Lighting House', category: 'Lighting', leadTime: '1 week' },
]

function Orders({ job, change, live }: Props & { live: boolean }) {
  const { fmt } = useMoney()
  const [suppliers, setSuppliers] = useState<SupplierLite[]>(live ? [] : SAMPLE_SUPPLIERS)
  const [d, setD] = useState({ supplierId: '', supplierName: '', item: '', amount: 0, status: 'quoted' as OrderStatus, expected: '' })
  useEffect(() => {
    if (live) void listAll<SupplierLite>('suppliers').then((s) => setSuppliers(s.sort((a, b) => a.name.localeCompare(b.name)))).catch(() => setSuppliers([]))
  }, [live])
  const byId = useMemo(() => new Map(suppliers.map((s) => [s.id, s])), [suppliers])
  const patch = (id: string, p: Partial<JobRow['orders'][number]>) => change((j) => ({ ...j, orders: j.orders.map((o) => (o.id === id ? { ...o, ...p } : o)) }))
  const t0 = today()
  const statusTone: Record<OrderStatus, string> = { quoted: 'bg-beige', ordered: 'bg-[#f3e3c8] text-[#6b4a17]', paid: 'bg-[#d9e2ea] text-[#2c4660]', delivered: 'bg-[#e3ecdf] text-[#34503a]' }
  return (
    <div className="space-y-5">
      <Panel title="Add an order" intro={<>Pick from your <Link to="/studio/suppliers" className="underline">supplier directory</Link>, or type any name.</>}>
        <form
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_8rem_8rem_9.5rem_auto] lg:items-end"
          onSubmit={(e) => {
            e.preventDefault()
            if (!d.item.trim()) return
            change((j) => ({ ...j, orders: [...j.orders, { id: uid(), ...d, item: d.item.trim(), notes: '' }] }))
            setD({ ...d, item: '', amount: 0 })
          }}
        >
          <F label="Supplier">
            <input
              className={input}
              list="supplier-list"
              value={d.supplierName}
              onChange={(e) => {
                const match = suppliers.find((s) => s.name === e.target.value)
                setD({ ...d, supplierName: e.target.value, supplierId: match?.id ?? '' })
              }}
              placeholder="Start typing…"
              maxLength={120}
            />
            <datalist id="supplier-list">
              {suppliers.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.category}
                </option>
              ))}
            </datalist>
          </F>
          <F label="Item">
            <input className={input} value={d.item} onChange={(e) => setD({ ...d, item: e.target.value })} placeholder="e.g. Kitchen worktops" maxLength={200} />
          </F>
          <F label="Amount">
            <input className={`${input} tabular-nums`} type="number" inputMode="numeric" min={0} value={d.amount || ''} onChange={(e) => setD({ ...d, amount: Number(e.target.value) || 0 })} />
          </F>
          <F label="Status">
            <select className={input} value={d.status} onChange={(e) => setD({ ...d, status: e.target.value as OrderStatus })}>
              {ORDER_STATUSES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </F>
          <F label="Expected">
            <input className={input} type="date" value={d.expected} onChange={(e) => setD({ ...d, expected: e.target.value })} />
          </F>
          <button type="submit" className={btnDark} disabled={!d.item.trim()}>
            <Plus className="size-4" aria-hidden /> Add
          </button>
        </form>
        {d.supplierId && byId.get(d.supplierId)?.leadTime && <p className="mt-2 text-xs text-ink-soft">Usual lead time: {byId.get(d.supplierId)!.leadTime}</p>}
      </Panel>

      {!job.orders.length && <p className="text-sm text-ink-soft">No orders yet.</p>}
      <ul className="grid gap-3 md:grid-cols-2">
        {job.orders.map((o) => {
          const s = byId.get(o.supplierId)
          const wa = s?.whatsapp || s?.phone
          const late = o.expected && o.expected < t0 && o.status !== 'delivered'
          return (
            <li key={o.id} className={`${card} p-4`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-ink-soft">{o.supplierName || 'No supplier'}</p>
                  <p className="font-medium">{o.item}</p>
                </div>
                <p className="shrink-0 font-semibold tabular-nums">{fmt(o.amount)}</p>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <div className="flex flex-wrap gap-1" role="group" aria-label="Order status">
                  {ORDER_STATUSES.map((st) => (
                    <button key={st.id} type="button" onClick={() => patch(o.id, { status: st.id })} aria-pressed={o.status === st.id} className={`rounded-full px-2.5 py-1 text-[0.7rem] font-medium transition ${o.status === st.id ? statusTone[st.id] + ' ring-1 ring-espresso/30' : 'text-ink-soft hover:bg-ivory'}`}>
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <label className={late ? 'font-semibold text-[#9a3b2e]' : 'text-ink-soft'}>
                  {late ? 'Late · expected ' : 'Expected '}
                  <input type="date" value={o.expected} onChange={(e) => patch(o.id, { expected: e.target.value })} className="bg-transparent outline-none" />
                </label>
                <span className="flex items-center gap-1">
                  {wa && (
                    <a href={`https://wa.me/${wa.replace(/\D/g, '')}?text=${encodeURIComponent(`Hello, following up on the order for ${o.item} (${job.title}).`)}`} target="_blank" rel="noopener noreferrer" className="rounded-full px-2 py-1 text-ink-soft hover:bg-ivory hover:text-espresso">
                      Follow up
                    </a>
                  )}
                  <button type="button" className={del} onClick={() => change((j) => ({ ...j, orders: j.orders.filter((x) => x.id !== o.id) }))} aria-label={`Delete order ${o.item}`}>
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </span>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

// ─── Photos ───────────────────────────────────────────────────────────

function Photos({ job, change }: Props) {
  const [stage, setStage] = useState<StageId>(job.stage)
  const [caption, setCaption] = useState('')
  const [pct, setPct] = useState<number | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [url, setUrl] = useState('')
  const canUpload = cloudinaryUploadsEnabled()
  const add = (u: string) => change((j) => ({ ...j, photos: [{ id: uid(), url: u, caption: caption.trim().slice(0, 200), stage, date: today(), share: true }, ...j.photos] }))
  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return
    setErr(null)
    for (const f of Array.from(files).slice(0, 10)) {
      if (!f.type.startsWith('image/')) continue
      try {
        setPct(0)
        const r = await uploadMedia(f, setPct)
        add(r.url)
      } catch (e) {
        setErr(e instanceof Error ? e.message : 'Upload failed.')
        break
      }
    }
    setPct(null)
    setCaption('')
  }
  return (
    <div className="space-y-5">
      <Panel title="Add progress photos" intro="Photos marked “Client sees this” appear on the client’s progress page.">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_11rem]">
          <input className={input} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Caption (optional), e.g. Wardrobes fitted" maxLength={200} aria-label="Caption" />
          <select className={input} value={stage} onChange={(e) => setStage(e.target.value as StageId)} aria-label="Stage">
            {STAGES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        {canUpload ? (
          <label className={`${btnDark} mt-3 cursor-pointer`}>
            <Upload className="size-4" aria-hidden /> {pct != null ? `Uploading… ${pct}%` : 'Take or choose photos'}
            <input type="file" accept="image/*" multiple className="sr-only" disabled={pct != null} onChange={(e) => void onFiles(e.target.files)} />
          </label>
        ) : (
          <div className="mt-3 space-y-2">
            <p className="rounded-2xl bg-ivory px-4 py-3 text-xs text-ink-soft">Photo uploads switch on when the Cloudinary upload preset is added (see Site setup). Until then you can paste a link to a photo.</p>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                if (!/^https:\/\//.test(url)) return setErr('Paste a link that starts with https://')
                add(url)
                setUrl('')
                setCaption('')
              }}
            >
              <input className={input} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" type="url" aria-label="Photo link" />
              <button type="submit" className={btn}>
                Add
              </button>
            </form>
          </div>
        )}
        {err && (
          <p role="alert" className="mt-2 text-sm text-[#9a3b2e]">
            {err}
          </p>
        )}
      </Panel>
      {!job.photos.length && <p className="text-sm text-ink-soft">No photos yet.</p>}
      {STAGES.filter((s) => job.photos.some((p) => p.stage === s.id)).map((s) => (
        <section key={s.id}>
          <h3 className="mb-2 text-sm font-semibold">{s.label}</h3>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {job.photos
              .filter((p) => p.stage === s.id)
              .map((p) => (
                <li key={p.id} className={`${card} overflow-hidden`}>
                  <a href={p.url} target="_blank" rel="noopener noreferrer">
                    <img src={p.url} alt={p.caption || `${s.label} photo`} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                  </a>
                  <div className="space-y-1.5 p-2.5">
                    <input value={p.caption} onChange={(e) => change((j) => ({ ...j, photos: j.photos.map((x) => (x.id === p.id ? { ...x, caption: e.target.value.slice(0, 200) } : x)) }))} placeholder="Add a caption" className="w-full rounded bg-transparent text-xs outline-none focus:bg-ivory" aria-label="Caption" />
                    <div className="flex items-center justify-between gap-2">
                      <button type="button" onClick={() => change((j) => ({ ...j, photos: j.photos.map((x) => (x.id === p.id ? { ...x, share: !x.share } : x)) }))} aria-pressed={p.share} className={`rounded-full px-2 py-0.5 text-[0.65rem] font-medium ${p.share ? 'bg-[#e3ecdf] text-[#34503a]' : 'bg-beige'}`}>
                        {p.share ? 'Client sees this' : 'Studio only'}
                      </button>
                      <button type="button" className={`${del} size-7`} onClick={() => change((j) => ({ ...j, photos: j.photos.filter((x) => x.id !== p.id) }))} aria-label="Remove photo">
                        <Trash2 className="size-3.5" aria-hidden />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

// ─── Client link ──────────────────────────────────────────────────────

function ClientLink({ job, change }: Props) {
  const [copied, setCopied] = useState(false)
  const link = job.share.token ? clientLink(job.share.token) : ''
  const turnOn = () => change((j) => ({ ...j, share: { ...j.share, on: true, token: j.share.token || newToken() } }))
  const msg = `Hello ${job.clientName.split(/\s+/)[0] || ''}, you can follow your ${job.title} project here: ${link}`
  const sharedPhotos = job.photos.filter((p) => p.share).length
  const sharedUpdates = job.updates.filter((u) => u.share).length
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel title="Private progress page" intro="A page only people with the link can open. It shows the stage, timeline, shared photos and updates. Never costs, suppliers or your notes.">
        {!job.share.on ? (
          <button type="button" className={btnDark} onClick={turnOn}>
            <Link2 className="size-4" aria-hidden /> Create client link
          </button>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-2 rounded-2xl bg-ivory p-2 pl-4">
              <code className="min-w-0 flex-1 truncate text-xs">{link}</code>
              <button type="button" className={btn} onClick={() => void copyText(link).then(setCopied)}>
                <Copy className="size-4" aria-hidden /> {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <a className={btnDark} href={`https://wa.me/${job.clientPhone.replace(/\D/g, '').replace(/^0/, '254')}?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="size-4" aria-hidden /> Send on WhatsApp
              </a>
              <a className={btn} href={link} target="_blank" rel="noopener noreferrer">
                <Eye className="size-4" aria-hidden /> See what they see
              </a>
            </div>
            <label className="flex items-center gap-2 pt-2 text-sm">
              <input type="checkbox" checked={job.share.payments} onChange={(e) => change((j) => ({ ...j, share: { ...j.share, payments: e.target.checked } }))} className="size-4 accent-[#45382f]" /> Show the payment schedule to the client
            </label>
            <div className="flex flex-wrap gap-2 border-t border-line pt-3">
              <button type="button" className={btn} onClick={() => change((j) => ({ ...j, share: { ...j.share, on: false } }))}>
                Turn off the link
              </button>
              <button type="button" className={btn} onClick={() => window.confirm('Make a new link? The old link will stop working.') && change((j) => ({ ...j, share: { ...j.share, on: true, token: newToken() } }))}>
                Make a new link
              </button>
            </div>
            <p className="text-xs text-ink-soft">Turning the link off removes the page straight away. Changes you make here show on it within seconds.</p>
          </div>
        )}
      </Panel>
      <Panel title="What the client sees">
        <ul className="space-y-2 text-sm">
          <li className="flex justify-between gap-3">
            <span className="text-ink-soft">Stage</span> <span>{stageLabel(job.stage)}</span>
          </li>
          <li className="flex justify-between gap-3">
            <span className="text-ink-soft">Handover</span> <span>{longDate(job.targetDate) || '–'}</span>
          </li>
          <li className="flex justify-between gap-3">
            <span className="text-ink-soft">Photos</span>{' '}
            <Link to={{ hash: 'photos' }} className="underline">
              {sharedPhotos} shared
            </Link>
          </li>
          <li className="flex justify-between gap-3">
            <span className="text-ink-soft">Updates</span> <span>{sharedUpdates} shared</span>
          </li>
          <li className="flex justify-between gap-3">
            <span className="text-ink-soft">Payments</span> <span>{job.share.payments ? 'Schedule shown' : 'Hidden'}</span>
          </li>
        </ul>
      </Panel>
    </div>
  )
}
