import { CalendarDays, Check, MessageCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { previewJobs } from '../components/studio/projects/shared'
import { Seo } from '../components/ui/Seo'
import { useContent } from '../content/store'
import { firebaseEnabled } from '../lib/firebase'
import { daysBetween, getClientView, longDate, moneyFormatter, shortDate, stageIndex, STAGES, today, toClientView, type ClientView } from '../lib/jobs'
import { whatsappLink } from '../lib/whatsapp'

/** The client's private progress page (/progress/<token>). Read-only, not indexed. */
export default function ClientProgress() {
  const { token = '' } = useParams()
  const { site } = useContent()
  const [view, setView] = useState<(ClientView & { updatedAt: Date | null }) | null | 'missing'>(null)
  useEffect(() => {
    if (!firebaseEnabled) {
      setView({ ...toClientView(previewJobs()[0], site.currency), updatedAt: new Date() })
      return
    }
    getClientView(token)
      .then((v) => setView(v ?? 'missing'))
      .catch(() => setView('missing'))
  }, [token, site.currency])

  if (view === null)
    return (
      <section className="min-h-[70svh] px-4 pt-36">
        <Seo title="Project progress" path="/progress" noindex />
        <p className="mx-auto max-w-3xl text-sm text-ink-soft">Loading your project…</p>
      </section>
    )
  if (view === 'missing')
    return (
      <section className="min-h-[70svh] px-4 pt-36">
        <Seo title="Project progress" path="/progress" noindex />
        <div className="mx-auto max-w-xl text-center">
          <h1 className="font-display text-4xl">This link isn’t active</h1>
          <p className="mt-3 text-sm text-ink-soft">The studio may have turned it off or sent you a new one. Please ask ISOE Interiors for the latest link.</p>
        </div>
      </section>
    )

  const at = stageIndex(view.stage)
  const fmt = moneyFormatter(view.currency)
  const left = view.targetDate ? daysBetween(today(), view.targetDate) : null
  const wa = whatsappLink(`Hello ISOE Interiors, a question about my project: ${view.title}`)

  return (
    <section className="px-4 pb-24 pt-28 sm:pt-36">
      <Seo title="Project progress" path="/progress" noindex />
      <div className="mx-auto max-w-4xl space-y-8">
        <header>
          <p className="eyebrow">Your project{view.clientName ? `, ${view.clientName}` : ''}</p>
          <h1 className="mt-2 font-display text-4xl leading-tight sm:text-6xl">{view.title}</h1>
          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-soft">
            <span className="flex items-center gap-1.5">
              <CalendarDays className="size-4" aria-hidden /> Handover {longDate(view.targetDate) || 'to be confirmed'}
            </span>
            {left != null && left >= 0 && view.stage !== 'handover' && <span>{left === 0 ? 'Today' : `${left} days to go`}</span>}
            {view.updatedAt && <span>Updated {view.updatedAt.toLocaleDateString('en-KE', { day: 'numeric', month: 'short' })}</span>}
          </p>
        </header>

        {/* Stages */}
        <ol className="relative space-y-0 border-l border-line pl-6 sm:grid sm:grid-cols-6 sm:gap-2 sm:space-y-0 sm:border-l-0 sm:pl-0">
          {STAGES.map((s, i) => {
            const done = i < at || (view.stage === 'handover' && i === at)
            const now = i === at && !done
            return (
              <li key={s.id} className="relative pb-5 sm:pb-0">
                <span className={`absolute -left-[2.05rem] top-0 grid size-6 place-items-center rounded-full text-[0.7rem] font-bold sm:static sm:mb-2 ${done ? 'bg-espresso text-ivory' : now ? 'bg-bronze text-white ring-4 ring-bronze/20' : 'bg-beige text-ink-soft'}`}>{done ? <Check className="size-3.5" aria-hidden /> : i + 1}</span>
                <span className="hidden h-0.5 w-full sm:absolute sm:left-8 sm:top-3 sm:block sm:w-[calc(100%-2.5rem)]" aria-hidden>
                  {i < STAGES.length - 1 && <span className={`block h-full ${i < at ? 'bg-espresso' : 'bg-beige'}`} />}
                </span>
                <p className={`text-sm ${now ? 'font-semibold' : done ? '' : 'text-ink-soft'}`}>{s.label}</p>
                <p className="text-xs text-ink-soft">{now ? 'In progress' : view.stageDates[s.id] && done ? shortDate(view.stageDates[s.id]!) : ''}</p>
              </li>
            )
          })}
        </ol>

        {view.updates.length > 0 && (
          <div>
            <h2 className="font-display text-3xl">Latest from the studio</h2>
            <ul className="mt-4 space-y-3">
              {view.updates.map((u, i) => (
                <li key={i} className="border border-line bg-white p-4">
                  <p className="text-xs text-ink-soft">{longDate(u.date)}</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm">{u.text}</p>
                </li>
              ))}
            </ul>
          </div>
        )}

        {view.photos.length > 0 && (
          <div>
            <h2 className="font-display text-3xl">Photos</h2>
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {view.photos.map((p, i) => (
                <li key={i}>
                  <a href={p.url} target="_blank" rel="noopener noreferrer">
                    <img src={p.url} alt={p.caption || 'Project photo'} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                  </a>
                  <p className="mt-1 text-xs text-ink-soft">
                    {p.caption && `${p.caption} · `}
                    {shortDate(p.date)}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}

        {view.payments && view.payments.length > 0 && (
          <div>
            <h2 className="font-display text-3xl">Payment schedule</h2>
            <ul className="mt-4 divide-y divide-line border border-line bg-white">
              {view.payments.map((p, i) => (
                <li key={i} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span>
                    <span className="block">{p.label}</span>
                    <span className="block text-xs text-ink-soft">{p.paid ? 'Received, thank you' : p.due ? `Due ${longDate(p.due)}` : ''}</span>
                  </span>
                  <span className={`tabular-nums ${p.paid ? 'text-[#34503a]' : ''}`}>{fmt(p.amount)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {wa && (
          <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 bg-espresso px-5 py-3 text-[0.75rem] font-semibold uppercase tracking-[0.18em] text-ivory">
            <MessageCircle className="size-4" aria-hidden /> Message the studio
          </a>
        )}
      </div>
    </section>
  )
}
