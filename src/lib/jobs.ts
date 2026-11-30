import { getDb } from './firebase'
import type { LatLng } from './geo'

/**
 * Client projects ("jobs"): one Firestore document per project in `jobs`, admins only.
 * Everything a project needs lives in that one document (tasks, orders, payments,
 * photos), so a page load is a single read on the free Spark plan.
 *
 * A project can be shared with the client through a private link. Sharing writes a
 * trimmed copy (no costs, no supplier prices, no internal notes) to `clientViews/{token}`,
 * which anyone holding the random token can read, and nobody can list.
 */

export const STAGES = [
  { id: 'site-visit', label: 'Site visit', short: 'Visit', hint: 'Measure, photos and the brief' },
  { id: 'design', label: 'Design', short: 'Design', hint: 'Concepts, layouts, mood boards, 3D' },
  { id: 'approval', label: 'Approval', short: 'Approval', hint: 'Client signs off design and quote' },
  { id: 'procurement', label: 'Procurement', short: 'Buying', hint: 'Orders placed with suppliers' },
  { id: 'installation', label: 'Installation', short: 'Install', hint: 'Work on site' },
  { id: 'handover', label: 'Handover', short: 'Handover', hint: 'Snag list, styling and keys' },
] as const
export type StageId = (typeof STAGES)[number]['id']
export const stageIndex = (s: StageId) => Math.max(0, STAGES.findIndex((x) => x.id === s))
export const stageLabel = (s: StageId) => STAGES[stageIndex(s)].label

export interface Task {
  id: string
  title: string
  due: string
  stage: StageId
  done: boolean
  who: string
}

export const ORDER_STATUSES = [
  { id: 'quoted', label: 'Quoted' },
  { id: 'ordered', label: 'Ordered' },
  { id: 'paid', label: 'Paid' },
  { id: 'delivered', label: 'Delivered' },
] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]['id']

export interface Order {
  id: string
  supplierId: string
  supplierName: string
  item: string
  amount: number
  status: OrderStatus
  expected: string
  notes: string
}

export interface Cost {
  id: string
  label: string
  category: string
  amount: number
  date: string
}
export const COST_CATEGORIES = ['Labour', 'Transport', 'Materials', 'Site costs', 'Other']

export interface Payment {
  id: string
  label: string
  amount: number
  due: string
  /** Date the client paid, empty while unpaid. */
  paidOn: string
  method: string
}
export const PAY_METHODS = ['M-Pesa', 'Bank transfer', 'Cheque', 'Cash', 'Card']

export interface JobPhoto {
  id: string
  url: string
  caption: string
  stage: StageId
  date: string
  share: boolean
}

export interface JobUpdate {
  id: string
  date: string
  text: string
  share: boolean
}

export interface Job {
  title: string
  clientName: string
  clientPhone: string
  clientEmail: string
  location: string
  pin: LatLng | null
  propertyType: string
  inquiryId: string
  stage: StageId
  /** Day each stage was reached (YYYY-MM-DD). */
  stageDates: Partial<Record<StageId, string>>
  startDate: string
  targetDate: string
  /** What the client pays (contract value). */
  price: number
  /** What the studio expects to spend. */
  budget: number
  tasks: Task[]
  orders: Order[]
  costs: Cost[]
  payments: Payment[]
  photos: JobPhoto[]
  updates: JobUpdate[]
  notes: string
  archived: boolean
  share: { on: boolean; token: string; payments: boolean }
}
export type JobRow = Job & { id: string }

export const today = () => new Date().toISOString().slice(0, 10)
export const uid = () => (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`).replace(/-/g, '').slice(0, 12)
const addDays = (d: string, n: number) => new Date(new Date(`${d}T12:00:00Z`).getTime() + n * 86400000).toISOString().slice(0, 10)

/** Starter checklist for a new project, with due dates spread across a typical 10-week job. */
export function starterTasks(start: string): Task[] {
  const t = (title: string, stage: StageId, days: number): Task => ({ id: uid(), title, stage, due: addDays(start, days), done: false, who: '' })
  return [
    t('Measure rooms and take site photos', 'site-visit', 0),
    t('Write up the brief and budget', 'site-visit', 2),
    t('Concept mood board and layout', 'design', 10),
    t('Finishes, furniture and lighting schedule', 'design', 17),
    t('Send quote and design for sign-off', 'approval', 21),
    t('Collect deposit', 'approval', 24),
    t('Place supplier orders', 'procurement', 28),
    t('Confirm delivery dates', 'procurement', 35),
    t('Site work starts', 'installation', 42),
    t('Snag list walk-through', 'handover', 66),
    t('Styling, photos and handover', 'handover', 70),
  ]
}

/** The usual Kenyan studio split: 50% deposit, 40% before installation, 10% on handover. */
export function starterPayments(price: number, start: string): Payment[] {
  const p = (label: string, share: number, days: number): Payment => ({ id: uid(), label, amount: Math.round(price * share), due: addDays(start, days), paidOn: '', method: '' })
  return [p('Deposit (50%)', 0.5, 24), p('Before installation (40%)', 0.4, 40), p('On handover (10%)', 0.1, 70)]
}

export function blankJob(partial: Partial<Job> = {}): Job {
  const start = partial.startDate || today()
  return {
    title: '',
    clientName: '',
    clientPhone: '',
    clientEmail: '',
    location: '',
    pin: null,
    propertyType: '',
    inquiryId: '',
    stage: 'site-visit',
    stageDates: { 'site-visit': start },
    startDate: start,
    targetDate: addDays(start, 70),
    price: 0,
    budget: 0,
    tasks: [],
    orders: [],
    costs: [],
    payments: [],
    photos: [],
    updates: [],
    notes: '',
    archived: false,
    share: { on: false, token: '', payments: false },
    ...partial,
  }
}

/** Fill any missing fields from older or partial documents. */
export function normalise(d: Partial<Job> & { id: string }): JobRow {
  const b = blankJob()
  return { ...b, ...d, share: { ...b.share, ...(d.share ?? {}) }, stageDates: d.stageDates ?? {}, id: d.id }
}

// ─── Numbers ──────────────────────────────────────────────────────────

const sum = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((s, x) => s + (Number.isFinite(f(x)) ? f(x) : 0), 0)

export function money(j: Job) {
  const committed = sum(j.orders.filter((o) => o.status !== 'quoted'), (o) => o.amount)
  const quoted = sum(j.orders.filter((o) => o.status === 'quoted'), (o) => o.amount)
  const costs = sum(j.costs, (c) => c.amount)
  const spent = committed + costs
  const received = sum(j.payments.filter((p) => p.paidOn), (p) => p.amount)
  const scheduled = sum(j.payments, (p) => p.amount)
  const overdue = j.payments.filter((p) => !p.paidOn && p.due && p.due < today())
  return { committed, quoted, costs, spent, received, scheduled, overdue, left: j.budget - spent, margin: j.price - spent, toCollect: j.price - received }
}

export function taskStats(j: Job) {
  const t = today()
  const open = j.tasks.filter((x) => !x.done)
  return { open: open.length, done: j.tasks.length - open.length, total: j.tasks.length, overdue: open.filter((x) => x.due && x.due < t).length, next: [...open].sort((a, b) => (a.due || '9').localeCompare(b.due || '9'))[0] ?? null }
}

/** 0–1 through the six stages (handover counts as complete once reached). */
export const stageProgress = (j: Job) => (stageIndex(j.stage) + (j.stage === 'handover' ? 1 : 0.5)) / STAGES.length

export function moneyFormatter(currency: { code: string; locale: string }) {
  let f: Intl.NumberFormat
  try {
    f = new Intl.NumberFormat(currency.locale, { style: 'currency', currency: currency.code, maximumFractionDigits: 0 })
  } catch {
    f = new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES', maximumFractionDigits: 0 })
  }
  return (n: number) => f.format(Number.isFinite(n) ? n : 0)
}

export const shortDate = (d: string) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '')
export const longDate = (d: string) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString('en-KE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '')
export const daysBetween = (a: string, b: string) => Math.round((new Date(`${b}T12:00:00Z`).getTime() - new Date(`${a}T12:00:00Z`).getTime()) / 86400000)

// ─── Client view (shared link) ────────────────────────────────────────

export interface ClientView {
  title: string
  clientName: string
  stage: StageId
  stageDates: Partial<Record<StageId, string>>
  startDate: string
  targetDate: string
  photos: { url: string; caption: string; stage: StageId; date: string }[]
  updates: { date: string; text: string }[]
  payments: { label: string; amount: number; due: string; paid: boolean }[] | null
  currency: { code: string; locale: string }
}

export function toClientView(j: Job, currency: { code: string; locale: string }): ClientView {
  return {
    title: j.title,
    clientName: j.clientName.split(/\s+/)[0] ?? '',
    stage: j.stage,
    stageDates: j.stageDates,
    startDate: j.startDate,
    targetDate: j.targetDate,
    photos: j.photos.filter((p) => p.share).slice(0, 60).map(({ url, caption, stage, date }) => ({ url, caption, stage, date })),
    updates: j.updates.filter((u) => u.share).slice(0, 60).map(({ date, text }) => ({ date, text })),
    payments: j.share.payments ? j.payments.map((p) => ({ label: p.label, amount: p.amount, due: p.due, paid: !!p.paidOn })) : null,
    currency,
  }
}

/** 24 random URL-safe characters (~143 bits): unguessable, so the link itself is the key. */
export function newToken() {
  const a = new Uint8Array(18)
  crypto.getRandomValues(a)
  return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export const clientLink = (token: string) => `${location.origin}${import.meta.env.VITE_ROUTER === 'hash' ? '/#' : ''}/progress/${token}`

// ─── Firestore ────────────────────────────────────────────────────────

const clean = (x: unknown) => JSON.parse(JSON.stringify(x)) as Record<string, unknown>

export async function listJobs(): Promise<JobRow[]> {
  const db = await getDb()
  const { collection, getDocs } = await import('firebase/firestore')
  const snap = await getDocs(collection(db, 'jobs'))
  return snap.docs.map((d) => normalise({ id: d.id, ...(d.data() as Partial<Job>) }))
}

export async function getJob(id: string): Promise<JobRow | null> {
  const db = await getDb()
  const { doc, getDoc } = await import('firebase/firestore')
  const s = await getDoc(doc(db, 'jobs', id))
  return s.exists() ? normalise({ id: s.id, ...(s.data() as Partial<Job>) }) : null
}

export async function createJob(j: Job): Promise<string> {
  const db = await getDb()
  const { addDoc, collection, serverTimestamp } = await import('firebase/firestore')
  const ref = await addDoc(collection(db, 'jobs'), { ...clean(j), createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
  return ref.id
}

/** Saves the project and keeps its client link (if shared) in step. */
export async function saveJob(id: string, j: Job, currency: { code: string; locale: string }) {
  const db = await getDb()
  const { deleteDoc, doc, serverTimestamp, setDoc } = await import('firebase/firestore')
  await setDoc(doc(db, 'jobs', id), { ...clean(j), updatedAt: serverTimestamp() }, { merge: true })
  if (j.share.token) {
    const ref = doc(db, 'clientViews', j.share.token)
    if (j.share.on) await setDoc(ref, { ...clean(toClientView(j, currency)), updatedAt: serverTimestamp() })
    else await deleteDoc(ref).catch(() => undefined)
  }
}

export async function deleteClientView(token: string) {
  const db = await getDb()
  const { deleteDoc, doc } = await import('firebase/firestore')
  await deleteDoc(doc(db, 'clientViews', token))
}

export async function deleteJob(id: string, j: Job) {
  const db = await getDb()
  const { deleteDoc, doc } = await import('firebase/firestore')
  if (j.share.token) await deleteDoc(doc(db, 'clientViews', j.share.token)).catch(() => undefined)
  await deleteDoc(doc(db, 'jobs', id))
}

export async function getClientView(token: string): Promise<(ClientView & { updatedAt: Date | null }) | null> {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null
  const db = await getDb()
  const { doc, getDoc } = await import('firebase/firestore')
  const s = await getDoc(doc(db, 'clientViews', token))
  if (!s.exists()) return null
  const d = s.data() as ClientView & { updatedAt?: { toDate: () => Date } }
  return { ...d, updatedAt: d.updatedAt?.toDate?.() ?? null }
}

// ─── Sample data (preview builds without Firebase) ────────────────────

export function sampleJobs(): JobRow[] {
  const t = today()
  const d = (n: number) => addDays(t, n)
  const mk = (id: string, p: Partial<Job>, stageAt: number): JobRow => {
    const start = p.startDate!
    const tasks = starterTasks(start).map((x) => ({ ...x, done: stageIndex(x.stage) < stageAt || (stageIndex(x.stage) === stageAt && x.due < d(-3)) }))
    const payments = starterPayments(p.price ?? 0, start).map((x, i) => ({ ...x, paidOn: i < (stageAt >= 4 ? 2 : stageAt >= 2 ? 1 : 0) ? x.due : '', method: 'M-Pesa' }))
    const stageDates = Object.fromEntries(STAGES.slice(0, stageAt + 1).map((s, i) => [s.id, addDays(start, [0, 3, 20, 26, 42, 66][i])]))
    return { ...blankJob(p), tasks, payments, stageDates, stage: STAGES[stageAt].id, id }
  }
  return [
    {
      ...mk('j1', { title: 'Kilimani apartment living room', clientName: 'Sample Client A', clientPhone: '+254 700 000 001', location: 'Kilimani, Nairobi', propertyType: 'Apartment', startDate: d(-46), targetDate: d(24), price: 1850000, budget: 1200000, pin: { lat: -1.2905, lng: 36.7836 } }, 4),
      orders: [
        { id: 'o1', supplierId: 's1', supplierName: 'Example Joinery Workshop', item: 'TV wall unit and shelving', amount: 320000, status: 'delivered', expected: d(-6), notes: '' },
        { id: 'o2', supplierId: 's2', supplierName: 'Example Lighting House', item: 'Pendants and wall lights', amount: 145000, status: 'paid', expected: d(3), notes: '' },
        { id: 'o3', supplierId: '', supplierName: 'Fabric house', item: 'Curtains, sheers and tracks', amount: 98000, status: 'ordered', expected: d(9), notes: '' },
        { id: 'o4', supplierId: '', supplierName: 'Rug importer', item: 'Wool rug 2.4 × 3 m', amount: 86000, status: 'quoted', expected: '', notes: '' },
      ],
      costs: [
        { id: 'c1', label: 'Fundi team, week 1', category: 'Labour', amount: 60000, date: d(-4) },
        { id: 'c2', label: 'Lorry to site', category: 'Transport', amount: 8500, date: d(-6) },
      ],
      updates: [
        { id: 'u1', date: d(-2), text: 'TV wall is up and the painters finished the feature wall. Lighting goes in on Thursday.', share: true },
        { id: 'u2', date: d(-9), text: 'All joinery delivered to site.', share: true },
      ],
      photos: [
        { id: 'p1', url: '/videos/media-wall.webp', caption: 'TV wall finished', stage: 'installation', date: d(-2), share: true },
        { id: 'p2', url: '/videos/living-dining.webp', caption: 'Living and dining layout', stage: 'design', date: d(-38), share: true },
        { id: 'p3', url: '/videos/renovation-before-after.webp', caption: 'Before work started', stage: 'site-visit', date: d(-46), share: false },
      ],
      share: { on: true, token: 'sample-preview-token-000', payments: true },
    },
    {
      ...mk('j2', { title: 'Karen family home, kitchen and dining', clientName: 'Sample Client B', location: 'Karen, Nairobi', propertyType: 'House', startDate: d(-18), targetDate: d(60), price: 3200000, budget: 2100000 }, 1),
      orders: [],
    },
    {
      ...mk('j3', { title: 'Westlands office reception', clientName: 'Sample Company C', location: 'Westlands, Nairobi', propertyType: 'Office', startDate: d(-30), targetDate: d(35), price: 2400000, budget: 1650000 }, 3),
      orders: [{ id: 'o5', supplierId: 's1', supplierName: 'Example Joinery Workshop', item: 'Reception desk', amount: 410000, status: 'ordered', expected: d(12), notes: '' }],
    },
    mk('j4', { title: 'Runda master bedroom suite', clientName: 'Sample Client D', location: 'Runda, Nairobi', propertyType: 'House', startDate: d(-3), targetDate: d(80), price: 950000, budget: 600000 }, 0),
    mk('j5', { title: 'Lavington townhouse refresh', clientName: 'Sample Client E', location: 'Lavington, Nairobi', propertyType: 'Townhouse', startDate: d(-25), targetDate: d(45), price: 1400000, budget: 900000 }, 2),
  ]
}
