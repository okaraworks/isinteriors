import { REPO_ACTIONS_URL } from '../../config/integrations'
import type { ChecklistItem } from '../../content/checklist'

/** The site setup to-do list (shown on Overview and Website content). */
export function SetupChecklist({ items, base = '' }: { items: ChecklistItem[]; base?: string }) {
  const required = items.filter((i) => !i.optional)
  const doneCount = required.filter((i) => i.done).length
  const groups = ['Studio details', 'Portfolio', 'Pricing', 'Service keys'] as const
  return (
    <section id="setup" aria-labelledby="setup-t" className="border border-line bg-white p-5 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">To do</p>
          <h2 id="setup-t" className="mt-2 font-display text-3xl leading-tight">
            Site setup
          </h2>
        </div>
        <p className="text-sm tabular-nums text-ink-soft">
          {doneCount} of {required.length} essentials done
        </p>
      </div>
      <div className="mt-4 h-1.5 bg-beige/70" aria-hidden>
        <div className="h-full bg-taupe transition-[width] duration-700" style={{ width: `${(doneCount / Math.max(1, required.length)) * 100}%` }} />
      </div>
      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        {groups.map((g) => (
          <div key={g}>
            <h3 className="eyebrow !text-espresso">{g}</h3>
            {g === 'Service keys' && (
              <p className="mt-2 text-xs text-ink-soft">
                These are build-time settings, so they can&rsquo;t be edited here. Add each as a GitHub repository variable, then{' '}
                <a href={REPO_ACTIONS_URL} target="_blank" rel="noopener noreferrer" className="link-underline">
                  re-run the deploy ↗
                </a>
                .
              </p>
            )}
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {items
                .filter((i) => i.group === g)
                .map((i) => (
                  <li key={i.id} className="flex items-start gap-3 py-3 text-sm">
                    <span aria-hidden className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[0.75rem] ${i.done ? 'bg-espresso text-ivory' : 'border border-taupe text-transparent'}`}>
                      ✓
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="font-medium">{i.label}</span>
                      <span className="sr-only">{i.done ? ' (done)' : ' (to do)'}</span>
                      {i.optional && <span className="ml-2 text-[0.75rem] uppercase tracking-[0.18em] text-ink-soft">Optional</span>}
                      {!i.done && <span className="mt-0.5 block text-xs text-ink-soft">{i.how}</span>}
                    </span>
                    {!i.done && (
                      <a href={i.href.startsWith('#') ? `${base}${i.href}` : i.href} {...(i.href.startsWith('#') ? {} : { target: '_blank', rel: 'noopener noreferrer' })} className="link-underline shrink-0 text-[0.75rem] font-semibold uppercase tracking-[0.18em]">
                        {i.href.startsWith('#') ? 'Edit' : 'Open ↗'}
                      </a>
                    )}
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}

