import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { SetupChecklist } from '../components/studio/SetupChecklist'
import { STUDIO_NAV, StudioShell } from '../components/studio/StudioShell'
import { setupChecklist } from '../content/checklist'
import { loadContent, useContent } from '../content/store'
import { playbook } from '../data/marketingPlaybook'
import { getDb } from '../lib/firebase'
import { dayList } from '../lib/statsAggregate'
import { getOne, recent } from '../lib/studioData'

interface Numbers {
  newInquiries: number
  inquiries30: number
  views30: number
  subscribers: number
  playbookDone: number
  latest: { id: string; name: string; type: string; location: string; created: Date | null }[]
}
const playbookTotal = playbook.reduce((n, g) => n + g.items.length, 0)
const SAMPLE: Numbers = {
  newInquiries: 3,
  inquiries30: 11,
  views30: 1840,
  subscribers: 27,
  playbookDone: 6,
  latest: [
    { id: 'a', name: 'Sample client', type: 'site-visit', location: 'Kilimani', created: new Date() },
    { id: 'b', name: 'Sample client', type: 'consultation', location: 'Karen', created: new Date(Date.now() - 86400000) },
  ],
}

/** Studio home: the numbers that matter, what needs a reply, and the setup to-do list. */
export default function StudioOverview() {
  return (
    <StudioShell title="Overview" intro="Good to see you. Here’s what needs attention today." preview={<Overview data={SAMPLE} />}>
      {() => <LiveOverview />}
    </StudioShell>
  )
}

function LiveOverview() {
  const [data, setData] = useState<Numbers | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    void loadContent(true)
    void (async () => {
      try {
        const db = await getDb()
        const { collection, getCountFromServer, query, where } = await import('firebase/firestore')
        const count = (q: Parameters<typeof getCountFromServer>[0]) => getCountFromServer(q).then((s) => s.data().count)
        const [newInquiries, views30, subscribers, latest, progress] = await Promise.all([
          count(query(collection(db, 'inquiries'), where('status', '==', 'new'))),
          count(query(collection(db, 'events'), where('day', '>=', dayList(30)[0]))),
          count(collection(db, 'subscribers')),
          recent<{ name: string; type: string; location: string; status: string }>('inquiries', 30, 200),
          getOne<{ done?: Record<string, boolean> }>('studio', 'marketing'),
        ])
        setData({
          newInquiries,
          inquiries30: latest.length,
          views30,
          subscribers,
          playbookDone: Object.values(progress?.done ?? {}).filter(Boolean).length,
          latest: latest.filter((i) => i.status === 'new').slice(0, 5),
        })
      } catch {
        setError(true)
      }
    })()
  }, [])
  if (error) return <p className="text-sm text-[#9a3b2e]">Couldn’t load the numbers. Check that the latest database rules are deployed.</p>
  return <Overview data={data} />
}

function Overview({ data }: { data: Numbers | null }) {
  const content = useContent()
  const v = (n: number | undefined) => (data ? new Intl.NumberFormat('en-KE').format(n ?? 0) : '…')
  const kpis = [
    { label: 'New inquiries', value: v(data?.newInquiries), to: '/studio/inquiries', note: 'waiting for a reply' },
    { label: 'Inquiries', value: v(data?.inquiries30), to: '/studio/inquiries', note: 'last 30 days' },
    { label: 'Activity', value: v(data?.views30), to: '/studio/stats', note: 'page views & saves, 30 days' },
    { label: 'Subscribers', value: v(data?.subscribers), to: '/studio/marketing#newsletter', note: 'newsletter list' },
  ]
  return (
    <div className="space-y-10">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => (
          <Link key={k.label} to={k.to} className="group border border-line bg-white p-4 transition hover:border-espresso sm:p-5">
            <p className="eyebrow">{k.label}</p>
            <p className="mt-2 font-display text-4xl tabular-nums">{k.value}</p>
            <p className="mt-1 text-xs text-ink-soft">{k.note}</p>
          </Link>
        ))}
      </div>

      <section aria-labelledby="reply-t" className="border border-line bg-white p-5 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="reply-t" className="font-display text-3xl">
            Waiting for a reply
          </h2>
          <Link to="/studio/inquiries" className="link-underline text-sm">
            All inquiries →
          </Link>
        </div>
        {data && data.latest.length === 0 ? (
          <p className="mt-6 text-sm text-ink-soft">You’re all caught up. New site-visit and consultation requests will show here.</p>
        ) : (
          <ul className="mt-6 divide-y divide-line border-y border-line">
            {(data?.latest ?? []).map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span>
                  <span className="font-medium">{i.name}</span> <span className="text-ink-soft">· {i.type === 'site-visit' ? 'Site visit' : 'Consultation'} · {i.location}</span>
                </span>
                <span className="text-xs text-ink-soft">{i.created?.toLocaleDateString('en-KE', { day: 'numeric', month: 'short' })}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Link to="/studio/marketing#playbook" className="block border border-line bg-white p-5 transition hover:border-espresso sm:p-8">
          <p className="eyebrow">Growth playbook</p>
          <p className="mt-2 font-display text-3xl">
            {data ? data.playbookDone : '…'} of {playbookTotal} steps done
          </p>
          <div className="mt-4 h-1.5 bg-beige/70" aria-hidden>
            <div className="h-full bg-taupe" style={{ width: `${((data?.playbookDone ?? 0) / playbookTotal) * 100}%` }} />
          </div>
          <p className="mt-3 text-sm text-ink-soft">Free steps to get found on Google, grow on Instagram and win more clients.</p>
        </Link>
        <Link to="/studio/marketing#levers" className="block border border-line bg-white p-5 transition hover:border-espresso sm:p-8">
          <p className="eyebrow">Site banner</p>
          <p className="mt-2 font-display text-3xl">{content.marketing.announcement.active ? 'On' : 'Off'}</p>
          <p className="mt-3 text-sm text-ink-soft">{content.marketing.announcement.active ? content.marketing.announcement.text : 'Add an offer or news to the top of every page.'}</p>
        </Link>
      </div>

      <SetupChecklist items={setupChecklist(content)} base="/studio/content" />

      <section aria-labelledby="go-t">
        <h2 id="go-t" className="font-display text-3xl">
          Go to
        </h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {STUDIO_NAV.flatMap((g) => g.items.map((i) => ({ ...i, group: g.group })))
            .filter((i) => i.to !== '/studio')
            .map((i) => (
              <Link key={i.to} to={i.to} className="border border-line bg-white p-5 transition hover:border-espresso">
                <p className="eyebrow">{i.group}</p>
                <p className="mt-1 font-display text-2xl">{i.label}</p>
                <p className="mt-1 text-sm text-ink-soft">{i.hint}</p>
              </Link>
            ))}
        </div>
      </section>
    </div>
  )
}
