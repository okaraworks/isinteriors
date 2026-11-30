import type { User } from 'firebase/auth'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { site as siteConfig } from '../config/site'
import { getContent, loadContent, saveContent, useContent } from '../content/store'
import type { MarketingContent } from '../content/types'
import { channels, playbook } from '../data/marketingPlaybook'
import { firebaseEnabled } from '../lib/firebase'
import { ShareLinks } from '../components/profile/ProfileShare'
import { profileUrl } from '../lib/profilePdf'
import { copyText, downloadCsv, getOne, listAll, recent, removeItem, saveItem, setOne } from '../lib/studioData'
import { RankList } from '../components/studio/StatsDashboard'
import { StudioShell } from '../components/studio/StudioShell'
import { EditorCard, Field, smallBtn, TextInput } from '../components/studio/content/fields'

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const SITE = siteConfig.url
const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40)

/** Marketing hub: site levers, growth playbook, tracked links, inquiry sources, campaigns and newsletter. */
export default function StudioMarketing() {
  return (
    <StudioShell title="Marketing" preview={<Marketing user={null} />}>
      {(user) => <Marketing user={user} />}
    </StudioShell>
  )
}

const sections = [
  ['levers', 'Site banner & SEO'],
  ['playbook', 'Growth playbook'],
  ['links', 'Tracked links'],
  ['sources', 'Where inquiries come from'],
  ['campaigns', 'Campaigns'],
  ['newsletter', 'Newsletter'],
  ['profile', 'Company profile'],
] as const

function Marketing({ user }: { user: User | null }) {
  const content = useContent()
  const live = !!user && firebaseEnabled
  const [loaded, setLoaded] = useState(!firebaseEnabled)
  useEffect(() => {
    if (!firebaseEnabled) return
    void loadContent(true).then(() => setLoaded(true))
  }, [])
  if (!loaded) return <p className="text-sm text-ink-soft">Loading…</p>
  return (
    <div className="space-y-10">
      <nav aria-label="Marketing sections" className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {sections.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="link-underline">
            {label}
          </a>
        ))}
      </nav>
      <LeversEditor key={`m-${content.source}-${JSON.stringify(content.marketing.announcement)}`} initial={content.marketing} canSave={live} uid={user?.uid} />
      <Playbook live={live} />
      <LinkBuilder />
      <Sources live={live} />
      <Campaigns live={live} uid={user?.uid} />
      <Newsletter live={live} />
      <ProfileCard initial={content.marketing} canSave={live} uid={user?.uid} />
    </div>
  )
}

function Card({ id, eyebrow, title, intro, children }: { id: string; eyebrow?: string; title: string; intro?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-t`} className="scroll-mt-28 border border-line bg-white p-5 sm:p-8">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h2 id={`${id}-t`} className="mt-1 font-display text-3xl leading-tight">
        {title}
      </h2>
      {intro && <div className="mt-2 max-w-2xl text-sm text-ink-soft">{intro}</div>}
      <div className="mt-8">{children}</div>
    </section>
  )
}

function CopyBtn({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [ok, setOk] = useState(false)
  return (
    <button
      type="button"
      className={smallBtn}
      disabled={!text}
      onClick={() =>
        void copyText(text).then((r) => {
          setOk(r)
          setTimeout(() => setOk(false), 1500)
        })
      }
    >
      {ok ? 'Copied' : label}
    </button>
  )
}

/* ─── Banner + home SEO ───────────────────────────────────────────── */

function LeversEditor({ initial, canSave, uid }: { initial: MarketingContent; canSave: boolean; uid?: string }) {
  const [m, setM] = useState(initial)
  const a = m.announcement
  const setA = (p: Partial<MarketingContent['announcement']>) => setM((x) => ({ ...x, announcement: { ...x.announcement, ...p } }))
  const hrefOk = !a.href || a.href.startsWith('/') || a.href.startsWith('https://')
  const save = async () => {
    if (!hrefOk) throw new Error('The banner link must start with / (a page on this site) or https://')
    if (a.active && !a.text.trim()) throw new Error('Add banner text, or switch the banner off.')
    const latest = getContent().marketing // keep profile fields saved from the card below
    await saveContent('marketing', { ...latest, announcement: m.announcement, homeTitle: m.homeTitle, homeDescription: m.homeDescription }, uid!)
  }
  return (
    <EditorCard id="levers" title="Site banner & search listing" intro="A slim announcement bar at the top of every page, plus how the home page appears in Google." onSave={save} canSave={canSave} dirty={!same(m, initial)}>
      <div className="grid gap-8 sm:grid-cols-2">
        <label className="flex items-center gap-3 text-sm sm:col-span-2">
          <input type="checkbox" checked={a.active} onChange={(e) => setA({ active: e.target.checked })} /> Show the banner on the site
        </label>
        <div className="sm:col-span-2">
          <Field label="Banner text" hint={`${a.text.length}/160 · e.g. “December offer: free 3D concept with any full-home design”`}>
            <TextInput value={a.text} onChange={(v) => setA({ text: v })} maxLength={160} />
          </Field>
        </div>
        <Field label="Link label" hint="e.g. Book a visit">
          <TextInput value={a.linkLabel} onChange={(v) => setA({ linkLabel: v })} maxLength={40} />
        </Field>
        <Field label="Link" hint={hrefOk ? 'A page on this site like /book-a-site-visit, or https://…' : <span className="text-[#9a3b2e]">Start with / or https://</span>}>
          <TextInput value={a.href} onChange={(v) => setA({ href: v.trim() })} maxLength={300} />
        </Field>
        <Field label="Home page title in Google" hint={`${(m.homeTitle ?? '').length}/60 · leave empty for the default`}>
          <TextInput value={m.homeTitle ?? ''} onChange={(v) => setM((x) => ({ ...x, homeTitle: v || null }))} maxLength={70} />
        </Field>
        <Field label="Home page description in Google" hint={`${(m.homeDescription ?? '').length}/160 · mention Nairobi and what you do`}>
          <textarea value={m.homeDescription ?? ''} onChange={(e) => setM((x) => ({ ...x, homeDescription: e.target.value || null }))} maxLength={170} rows={3} className="field-input resize-y" />
        </Field>
      </div>
      <SerpPreview title={m.homeTitle} description={m.homeDescription} />
    </EditorCard>
  )
}

function SerpPreview({ title, description }: { title: string | null; description: string | null }) {
  return (
    <div className="mt-8 max-w-xl border border-line p-4 text-sm" aria-label="Search result preview">
      <p className="text-xs text-ink-soft">{SITE.replace('https://', '')}</p>
      <p className="mt-1 text-lg text-[#1a0dab]">{title || `${siteConfig.name} · Interior design`}</p>
      <p className="mt-1 text-ink-soft">{description || siteConfig.description}</p>
    </div>
  )
}

/* ─── Playbook ─────────────────────────────────────────────────────── */

type Progress = { done: Record<string, boolean>; notes: Record<string, string> }

function Playbook({ live }: { live: boolean }) {
  const [p, setP] = useState<Progress>({ done: {}, notes: {} })
  const [status, setStatus] = useState('')
  useEffect(() => {
    if (!live) return
    void getOne<Progress>('studio', 'marketing')
      .then((x) => x && setP({ done: x.done ?? {}, notes: x.notes ?? {} }))
      .catch(() => setStatus('Could not load progress.'))
  }, [live])
  const persist = (next: Progress) => {
    setP(next)
    if (!live) return
    setStatus('Saving…')
    void setOne('studio', 'marketing', next)
      .then(() => setStatus('Saved'))
      .catch(() => setStatus('Could not save. Try again.'))
  }
  const all = playbook.flatMap((g) => g.items)
  const done = all.filter((i) => p.done[i.id]).length
  return (
    <Card id="playbook" eyebrow="Growth" title="Growth playbook" intro="Free, proven steps for winning interior design clients in Nairobi. Tick them off as you go; your progress and notes are saved for the whole studio.">
      <div className="flex items-center justify-between gap-4 text-sm text-ink-soft">
        <span className="tabular-nums">
          {done} of {all.length} done
        </span>
        <span role="status">{status}</span>
      </div>
      <div className="mt-3 h-1.5 bg-beige/70" aria-hidden>
        <div className="h-full bg-taupe transition-[width] duration-700" style={{ width: `${(done / all.length) * 100}%` }} />
      </div>
      <div className="mt-8 space-y-10">
        {playbook.map((g) => (
          <div key={g.group}>
            <h3 className="font-display text-2xl">{g.group}</h3>
            <p className="mt-1 text-sm text-ink-soft">{g.intro}</p>
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {g.items.map((i) => (
                <li key={i.id} className="grid gap-3 py-4 sm:grid-cols-[1.5rem_1fr]">
                  <input type="checkbox" aria-label={`Done: ${i.title}`} checked={!!p.done[i.id]} onChange={(e) => persist({ ...p, done: { ...p.done, [i.id]: e.target.checked } })} className="mt-1 size-4" />
                  <div>
                    <p className={`font-medium ${p.done[i.id] ? 'text-ink-soft line-through' : ''}`}>
                      {i.title}
                      {i.cadence && <span className="ml-2 text-[0.75rem] font-semibold uppercase tracking-[0.16em] text-taupe">{i.cadence}</span>}
                    </p>
                    <p className="mt-1 text-sm text-ink-soft">{i.detail}</p>
                    {i.link && (
                      <a href={i.link.href} target="_blank" rel="noopener noreferrer" className="link-underline mt-1 inline-block text-sm">
                        {i.link.label} ↗
                      </a>
                    )}
                    <details className="mt-2 text-sm">
                      <summary className="cursor-pointer text-ink-soft">{p.notes[i.id] ? 'Notes ✓' : 'Add a note'}</summary>
                      <textarea
                        defaultValue={p.notes[i.id] ?? ''}
                        onBlur={(e) => e.target.value !== (p.notes[i.id] ?? '') && persist({ ...p, notes: { ...p.notes, [i.id]: e.target.value.slice(0, 1000) } })}
                        rows={2}
                        maxLength={1000}
                        aria-label={`Notes for ${i.title}`}
                        className="field-input mt-2 resize-y"
                      />
                    </details>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Card>
  )
}

/* ─── Tracked link builder ─────────────────────────────────────────── */

const PAGES = [
  ['/', 'Home'],
  ['/book-a-site-visit', 'Book a site visit'],
  ['/designs', 'Designs'],
  ['/projects', 'Projects'],
  ['/services', 'Services'],
  ['/company-profile', 'Company profile'],
] as const

function trackedUrl(path: string, source: string, medium: string, campaign?: string) {
  const q = new URLSearchParams({ utm_source: source, utm_medium: medium })
  if (campaign) q.set('utm_campaign', campaign)
  return `${SITE}${path === '/' ? '/' : path}?${q.toString()}`
}

function LinkBuilder() {
  const [path, setPath] = useState<string>('/')
  const [ch, setCh] = useState(0)
  const [campaign, setCampaign] = useState('')
  const c = channels[ch]
  const url = trackedUrl(path, c.source, c.medium, slugify(campaign) || undefined)
  return (
    <Card id="links" eyebrow="Measure" title="Tracked links" intro="Use a different link in each place you share the website. When someone sends an inquiry, the Inquiries tab and the chart below show which link brought them.">
      <div className="grid gap-6 sm:grid-cols-3">
        <Field label="Page">
          <select value={path} onChange={(e) => setPath(e.target.value)} className="field-input">
            {PAGES.map(([p, l]) => (
              <option key={p} value={p}>
                {l}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Where you'll share it">
          <select value={ch} onChange={(e) => setCh(Number(e.target.value))} className="field-input">
            {channels.map((x, i) => (
              <option key={x.label} value={i}>
                {x.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Campaign (optional)" hint="e.g. december-offer">
          <TextInput value={campaign} onChange={setCampaign} maxLength={40} />
        </Field>
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <code className="break-all bg-beige/50 px-3 py-2 text-xs">{url}</code>
        <CopyBtn text={url} label="Copy link" />
      </div>
    </Card>
  )
}

/* ─── Inquiry sources ──────────────────────────────────────────────── */

const SAMPLE_SOURCES = ['instagram / bio', 'instagram / bio', 'google.com', 'direct', 'google / gbp', 'whatsapp / message', 'instagram / social', 'direct', 'facebook / social']

function Sources({ live }: { live: boolean }) {
  const [list, setList] = useState<(string | null)[] | null>(live ? null : SAMPLE_SOURCES)
  const [err, setErr] = useState(false)
  useEffect(() => {
    if (!live) return
    void recent<{ source?: string }>('inquiries', 90)
      .then((r) => setList(r.map((x) => x.source ?? null)))
      .catch(() => setErr(true))
  }, [live])
  const items = useMemo(() => {
    const m = new Map<string, number>()
    for (const s of list ?? []) {
      const k = (s ?? 'not recorded').split(' / ').slice(0, 2).join(' / ')
      m.set(k, (m.get(k) ?? 0) + 1)
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([key, value]) => ({ key, label: key, value }))
  }, [list])
  return (
    <Card id="sources" eyebrow="Measure" title="Where inquiries come from" intro="Last 90 days. Based on the first link or website that brought each client (kept in their browser for 30 days). Inquiries sent before this feature show as “not recorded”.">
      {err ? <p className="text-sm text-[#9a3b2e]">Could not load inquiries.</p> : list === null ? <p className="text-sm text-ink-soft">Loading…</p> : <RankList title={`${list.length} inquiries${live ? '' : ' (sample)'}`} items={items} empty="No inquiries in the last 90 days" />}
    </Card>
  )
}

/* ─── Campaigns ───────────────────────────────────────────────────── */

interface Campaign {
  name: string
  offer: string
  start: string
  end: string
  region: string
  slug: string
  whatsapp: string
  social: string
  emailSubject: string
  emailBody: string
  status: 'draft' | 'live' | 'done'
}
const blankCampaign: Campaign = { name: '', offer: '', start: '', end: '', region: 'Nairobi', slug: '', whatsapp: '', social: '', emailSubject: '', emailBody: '', status: 'draft' }
const pickCampaign = (r: Partial<Campaign>): Campaign => Object.fromEntries((Object.keys(blankCampaign) as (keyof Campaign)[]).map((k) => [k, r[k] ?? blankCampaign[k]])) as unknown as Campaign

function draftTexts(c: Campaign) {
  const link = trackedUrl('/book-a-site-visit', 'whatsapp', 'message', c.slug || slugify(c.name))
  const until = c.end ? ` until ${new Date(c.end).toLocaleDateString('en-KE', { day: 'numeric', month: 'long' })}` : ''
  const where = c.region ? ` in ${c.region}` : ''
  return {
    whatsapp: `Hello! ${c.offer || c.name}${until}${where}. Book a site visit with ${siteConfig.name}: ${link}`,
    social: `${c.offer || c.name}${until}.\n\nWe design and deliver calm, considered interiors${where}. Book a site visit through the link in our bio.\n\n#NairobiInteriors #InteriorDesignKenya #${siteConfig.name.replace(/\W/g, '')}`,
    emailSubject: c.offer ? c.offer.slice(0, 80) : `${c.name} from ${siteConfig.name}`,
    emailBody: `Hello,\n\n${c.offer || c.name}${until}${where}.\n\nIf you're planning a new home, a refresh or an office, we'd love to help. Book a site visit here:\n${trackedUrl('/book-a-site-visit', 'newsletter', 'email', c.slug || slugify(c.name))}\n\nWarm regards,\n${siteConfig.name}\n\nYou're receiving this because you signed up on our website. Reply "unsubscribe" to stop.`,
  }
}

function Campaigns({ live, uid }: { live: boolean; uid?: string }) {
  const [rows, setRows] = useState<(Campaign & { id: string })[]>([])
  const [edit, setEdit] = useState<{ id: string | null; c: Campaign } | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const load = () => listAll<Campaign>('campaigns').then((r) => setRows(r.sort((a, b) => (b.start || '').localeCompare(a.start || ''))))
  useEffect(() => {
    if (live) void load().catch(() => setMsg('Could not load campaigns.'))
  }, [live])

  const save = async () => {
    if (!edit) return
    const c = { ...pickCampaign(edit.c), slug: edit.c.slug || slugify(edit.c.name) }
    if (!c.name.trim()) return setMsg('Give the campaign a name.')
    if (!live) {
      setRows((r) => (edit.id ? r.map((x) => (x.id === edit.id ? { ...c, id: x.id } : x)) : [{ ...c, id: crypto.randomUUID() }, ...r]))
      return setEdit(null)
    }
    try {
      await saveItem('campaigns', edit.id, c as unknown as Record<string, unknown>)
      setEdit(null)
      setMsg(null)
      await load()
    } catch {
      setMsg('Could not save the campaign.')
    }
  }
  const toBanner = async (c: Campaign) => {
    const announcement = { active: true, text: (c.offer || c.name).slice(0, 160), linkLabel: 'Book a visit', href: `/book-a-site-visit?utm_source=site&utm_medium=banner&utm_campaign=${c.slug || slugify(c.name)}` }
    if (!live || !uid) return setMsg('Preview only: on the live site this puts the offer in the site banner.')
    await saveContent('marketing', { ...getContent().marketing, announcement }, uid)
    setMsg(`“${announcement.text}” is now in the site banner. Switch it off under Site banner & SEO.`)
  }

  return (
    <Card id="campaigns" eyebrow="Promote" title="Campaigns" intro="Plan an offer, get ready-to-send WhatsApp, social and email text, and put it in the site banner with one click. Nothing is sent automatically.">
      <button type="button" className={smallBtn} onClick={() => setEdit({ id: null, c: { ...blankCampaign } })}>
        New campaign
      </button>
      {msg && (
        <p role="status" className="mt-4 text-sm text-ink-soft">
          {msg}
        </p>
      )}
      {edit && <CampaignForm value={edit.c} onChange={(c) => setEdit({ ...edit, c })} onSave={() => void save()} onCancel={() => setEdit(null)} />}
      <ul className="mt-6 space-y-4">
        {rows.map((r) => {
          const wa = r.whatsapp || draftTexts(r).whatsapp
          return (
            <li key={r.id} className="border border-line p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="eyebrow">
                    {r.status} {r.start && `· ${r.start}${r.end ? ` → ${r.end}` : ''}`} {r.region && `· ${r.region}`}
                  </p>
                  <h3 className="mt-1 font-display text-2xl">{r.name}</h3>
                  {r.offer && <p className="mt-1 text-sm">{r.offer}</p>}
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <a className={smallBtn} href={`https://wa.me/?text=${encodeURIComponent(wa)}`} target="_blank" rel="noopener noreferrer">
                  Share on WhatsApp
                </a>
                <CopyBtn text={wa} label="Copy WhatsApp text" />
                <CopyBtn text={r.social || draftTexts(r).social} label="Copy social post" />
                <CopyBtn text={`${r.emailSubject || draftTexts(r).emailSubject}\n\n${r.emailBody || draftTexts(r).emailBody}`} label="Copy email" />
                <button type="button" className={smallBtn} onClick={() => void toBanner(r)}>
                  Show on site banner
                </button>
                <button type="button" className={smallBtn} onClick={() => setEdit({ id: r.id, c: pickCampaign(r) })}>
                  Edit
                </button>
                <button
                  type="button"
                  className={smallBtn}
                  onClick={() => {
                    if (!window.confirm(`Delete “${r.name}”?`)) return
                    if (live) void removeItem('campaigns', r.id).then(load)
                    else setRows((x) => x.filter((y) => y.id !== r.id))
                  }}
                >
                  Delete
                </button>
              </div>
            </li>
          )
        })}
      </ul>
      {!rows.length && !edit && <p className="mt-6 text-sm text-ink-soft">No campaigns yet.</p>}
    </Card>
  )
}

function CampaignForm({ value: c, onChange, onSave, onCancel }: { value: Campaign; onChange: (c: Campaign) => void; onSave: () => void; onCancel: () => void }) {
  const up = <K extends keyof Campaign>(k: K, v: Campaign[K]) => onChange({ ...c, [k]: v })
  const d = draftTexts(c)
  const fill = () => onChange({ ...c, slug: c.slug || slugify(c.name), whatsapp: d.whatsapp, social: d.social, emailSubject: d.emailSubject, emailBody: d.emailBody })
  return (
    <div className="mt-6 border border-espresso p-5">
      <div className="grid gap-6 sm:grid-cols-2">
        <Field label="Name">
          <TextInput value={c.name} onChange={(v) => up('name', v)} maxLength={120} />
        </Field>
        <Field label="Status">
          <select value={c.status} onChange={(e) => up('status', e.target.value as Campaign['status'])} className="field-input">
            <option value="draft">Draft</option>
            <option value="live">Live</option>
            <option value="done">Done</option>
          </select>
        </Field>
        <div className="sm:col-span-2">
          <Field label="Offer" hint="One sentence, e.g. “Free 3D concept with any full-home design booked in December”">
            <TextInput value={c.offer} onChange={(v) => up('offer', v)} maxLength={160} />
          </Field>
        </div>
        <Field label="Starts">
          <TextInput type="date" value={c.start} onChange={(v) => up('start', v)} />
        </Field>
        <Field label="Ends">
          <TextInput type="date" value={c.end} onChange={(v) => up('end', v)} />
        </Field>
        <Field label="Region" hint="e.g. Nairobi, Westlands & Kilimani">
          <TextInput value={c.region} onChange={(v) => up('region', v)} maxLength={80} />
        </Field>
        <Field label="Link tag" hint="Used in tracked links; filled from the name">
          <TextInput value={c.slug} onChange={(v) => up('slug', slugify(v))} placeholder={slugify(c.name)} maxLength={40} />
        </Field>
      </div>
      <button type="button" className={`${smallBtn} mt-6`} onClick={fill}>
        Draft the messages for me
      </button>
      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        <Field label="WhatsApp message">
          <textarea value={c.whatsapp} onChange={(e) => up('whatsapp', e.target.value)} rows={4} maxLength={1000} className="field-input resize-y" />
        </Field>
        <Field label="Social post">
          <textarea value={c.social} onChange={(e) => up('social', e.target.value)} rows={4} maxLength={2200} className="field-input resize-y" />
        </Field>
        <Field label="Email subject">
          <TextInput value={c.emailSubject} onChange={(v) => up('emailSubject', v)} maxLength={120} />
        </Field>
        <Field label="Email body">
          <textarea value={c.emailBody} onChange={(e) => up('emailBody', e.target.value)} rows={6} maxLength={5000} className="field-input resize-y" />
        </Field>
      </div>
      <div className="mt-6 flex gap-3">
        <button type="button" onClick={onSave} className="bg-espresso px-5 py-3 text-[0.75rem] font-semibold uppercase tracking-[0.18em] text-ivory">
          Save campaign
        </button>
        <button type="button" className={smallBtn} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  )
}

/* ─── Newsletter ───────────────────────────────────────────────────── */

interface Subscriber {
  email: string
  name?: string
  source?: string | null
  createdAt?: { toDate: () => Date }
}

function Newsletter({ live }: { live: boolean }) {
  const [subs, setSubs] = useState<(Subscriber & { id: string })[]>(live ? [] : [{ id: 'x', email: 'reader@example.com', name: 'Sample reader', source: 'footer' }])
  const [err, setErr] = useState(false)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const load = () =>
    listAll<Subscriber>('subscribers')
      .then((r) => setSubs(r.sort((a, b) => (b.createdAt?.toDate().getTime() ?? 0) - (a.createdAt?.toDate().getTime() ?? 0))))
      .catch(() => setErr(true))
  useEffect(() => {
    if (live) void load()
  }, [live])
  const emails = subs.map((s) => s.email).join(', ')
  const remove = async (s: Subscriber & { id: string }) => {
    if (!window.confirm(`Remove ${s.email} from the list? Do this when someone unsubscribes.`)) return
    if (live) await removeItem('subscribers', s.id)
    setSubs((x) => x.filter((y) => y.id !== s.id))
  }
  return (
    <Card
      id="newsletter"
      eyebrow="Stay in touch"
      title="Newsletter"
      intro={
        <>
          People who ticked the sign-up box in the site footer. Write here, then send from your own email using BCC (fine for small lists), or import the CSV into{' '}
          <a href="https://www.brevo.com/" target="_blank" rel="noopener noreferrer" className="link-underline">
            Brevo ↗
          </a>{' '}
          (free up to 300 emails a day) for unsubscribe links and open rates. Remove anyone who asks to unsubscribe.
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm tabular-nums text-ink-soft">{err ? 'Could not load subscribers.' : `${subs.length} subscriber${subs.length === 1 ? '' : 's'}`}</span>
        <CopyBtn text={emails} label="Copy all emails (for BCC)" />
        <button
          type="button"
          className={smallBtn}
          disabled={!subs.length}
          onClick={() => downloadCsv(`isoe-subscribers-${new Date().toISOString().slice(0, 10)}.csv`, [['email', 'name', 'signed_up', 'source'], ...subs.map((s) => [s.email, s.name ?? '', s.createdAt?.toDate().toISOString().slice(0, 10) ?? '', s.source ?? ''])])}
        >
          Export CSV
        </button>
      </div>
      {subs.length > 0 && (
        <ul className="mt-4 max-h-72 divide-y divide-line overflow-y-auto border-y border-line text-sm">
          {subs.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 py-2">
              <span className="truncate">
                {s.email}
                {s.name && <span className="text-ink-soft"> · {s.name}</span>}
              </span>
              <button type="button" className={smallBtn} onClick={() => void remove(s)} aria-label={`Remove ${s.email}`}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-8 grid gap-6">
        <Field label="Subject">
          <TextInput value={subject} onChange={setSubject} maxLength={120} placeholder="New this season at ISOE" />
        </Field>
        <Field label="Message" hint="Tip: one finished project, one idea, one offer. Keep the unsubscribe line.">
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={8} className="field-input resize-y" placeholder={`Hello,\n\n…\n\nBook a site visit: ${trackedUrl('/book-a-site-visit', 'newsletter', 'email')}\n\nReply "unsubscribe" to stop receiving these emails.`} />
        </Field>
        <div className="flex flex-wrap gap-3">
          <CopyBtn text={`${subject}\n\n${body}`} label="Copy message" />
          <a className={smallBtn} href={`mailto:?bcc=${encodeURIComponent(subs.map((s) => s.email).join(','))}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}>
            Open in my email app (BCC)
          </a>
        </div>
      </div>
    </Card>
  )
}

/* ─── Company profile ──────────────────────────────────────────────── */

function ProfileCard({ initial, canSave, uid }: { initial: MarketingContent; canSave: boolean; uid?: string }) {
  const [intro, setIntro] = useState(initial.profileIntro ?? '')
  const [hl, setHl] = useState(initial.profileHighlights.join('\n'))
  const next = { ...initial, profileIntro: intro.trim() || null, profileHighlights: hl.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 12) }
  const dirty = !same(next, initial)
  return (
    <EditorCard
      id="profile"
      title="Company profile"
      intro={
        <>
          A profile built from your site content (projects, services, testimonials, contact, socials). It downloads as a PDF and shares in one tap. Nothing is sent unless you tap.{' '}
          <Link to="/company-profile" className="link-underline">
            Open the profile
          </Link>
        </>
      }
      onSave={() => saveContent('marketing', { ...getContent().marketing, profileIntro: next.profileIntro, profileHighlights: next.profileHighlights }, uid!)}
      canSave={canSave}
      dirty={dirty}
    >
      <div className="mb-8 border border-line bg-ivory p-5">
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/company-profile?download=1" className="inline-flex items-center gap-2 bg-espresso px-5 py-3 text-[0.75rem] font-semibold uppercase tracking-[0.18em] text-ivory">
            Download PDF
          </Link>
          <span className="text-xs text-ink-soft">Save your changes first. On a phone, open the profile and tap Share to send the PDF itself.</span>
        </div>
        <p className="eyebrow mt-5">Share the profile link</p>
        <ShareLinks className="mt-3" />
        <p className="mt-3 text-xs text-ink-soft">
          Each app gets its own tracked link, so Inquiries shows which one brought a client. A link that starts the download straight away: <code className="break-all">{profileUrl()}?download=1</code>
        </p>
      </div>
      <div className="grid gap-8 sm:grid-cols-2">
        <Field label="Introduction" hint="Two or three sentences about the studio. Leave empty for the default.">
          <textarea value={intro} onChange={(e) => setIntro(e.target.value)} rows={5} maxLength={1200} className="field-input resize-y" />
        </Field>
        <Field label="Highlights" hint="One per line, up to 12. Only facts you can stand behind, e.g. “Residential and office interiors across Nairobi”.">
          <textarea value={hl} onChange={(e) => setHl(e.target.value)} rows={5} className="field-input resize-y" />
        </Field>
      </div>
    </EditorCard>
  )
}
