import { BriefcaseBusiness, ChevronRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { firebaseEnabled } from '../../../lib/firebase'
import { listJobs, money, taskStats, type JobRow } from '../../../lib/jobs'
import { card, previewJobs, StageDots, useMoney } from './shared'

/** Overview card: active client projects, what's overdue and what's left to collect. */
export function ProjectsCard() {
  const { fmt } = useMoney()
  const [rows, setRows] = useState<JobRow[] | null>(firebaseEnabled ? null : previewJobs())
  useEffect(() => {
    if (firebaseEnabled) void listJobs().then(setRows).catch(() => setRows([]))
  }, [])
  const active = (rows ?? []).filter((j) => !j.archived)
  const overdue = active.reduce((n, j) => n + taskStats(j).overdue, 0)
  const toCollect = active.reduce((n, j) => n + Math.max(0, money(j).toCollect), 0)
  const soon = [...active].sort((a, b) => (a.targetDate || '9').localeCompare(b.targetDate || '9')).slice(0, 3)
  return (
    <section aria-labelledby="pj-t" className={`${card} p-5 sm:p-6`}>
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 id="pj-t" className="font-display text-3xl leading-none">
            Projects
          </h2>
          <p className="mt-1 text-xs text-ink-soft">{rows ? `${active.length} active · ${overdue ? `${overdue} tasks overdue` : 'nothing overdue'}` : 'Loading…'}</p>
        </div>
        <Link to="/studio/projects" className="text-sm text-ink-soft hover:text-espresso">
          See all
        </Link>
      </div>
      {rows && !active.length && (
        <Link to="/studio/projects?new=1" className="mt-4 flex items-center gap-3 rounded-2xl border border-line px-4 py-3 text-sm hover:border-espresso">
          <BriefcaseBusiness className="size-5" strokeWidth={1.75} aria-hidden />
          <span className="flex-1">Start your first client project</span>
          <ChevronRight className="size-4 text-taupe" aria-hidden />
        </Link>
      )}
      <ul className="mt-4 space-y-3">
        {soon.map((j) => (
          <li key={j.id}>
            <Link to={`/studio/projects/${j.id}`} className="block rounded-2xl px-1 py-1 hover:bg-ivory">
              <span className="block truncate text-sm font-medium">{j.title}</span>
              <span className="mb-2 block truncate text-xs text-ink-soft">{j.clientName}</span>
              <StageDots stage={j.stage} />
            </Link>
          </li>
        ))}
      </ul>
      {rows && active.length > 0 && <p className="mt-4 border-t border-line pt-3 text-xs text-ink-soft">To collect from clients: <span className="font-medium text-espresso tabular-nums">{fmt(toCollect)}</span></p>}
    </section>
  )
}
