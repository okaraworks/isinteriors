import { Calculator, Compass, Palette, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useLocation } from 'react-router'
import { BudgetEstimator } from '../tools/BudgetEstimator'
import { MoodboardBuilder } from '../tools/MoodboardBuilder'
import { StyleFinder } from '../tools/StyleFinder'
import { SectionHeading } from '../ui/SectionHeading'

type ToolId = 'style-finder' | 'moodboard' | 'budget'

const tools: { id: ToolId; label: string; short: string; icon: LucideIcon; intro: string }[] = [
  { id: 'style-finder', label: 'Find your style', short: 'Style', icon: Compass, intro: 'Five quick questions match you to the studio collection that fits how you want to live.' },
  { id: 'moodboard', label: 'Build a moodboard', short: 'Moodboard', icon: Palette, intro: 'Collect colours, materials and spaces you love, then send the board with your request.' },
  { id: 'budget', label: 'Estimate a budget', short: 'Budget', icon: Calculator, intro: 'An indicative range to help you plan. We confirm a detailed budget after visiting your space.' },
]

/**
 * The three planning tools share one section with tabs, so phones get one
 * tool at a time instead of several screens of controls. Links to
 * /#style-finder, /#moodboard and /#budget open the matching tab.
 */
export function Tools() {
  const { hash } = useLocation()
  const fromHash = (h: string) => tools.find((t) => `#${t.id}` === h)?.id
  const [active, setActive] = useState<ToolId>(() => fromHash(hash) ?? 'style-finder')
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({})

  const [prevHash, setPrevHash] = useState(hash)
  if (hash !== prevHash) {
    setPrevHash(hash)
    const id = fromHash(hash)
    if (id) setActive(id)
  }
  useEffect(() => {
    // Panels are hidden until chosen, so scroll to the section itself.
    if (tools.some((t) => `#${t.id}` === hash)) requestAnimationFrame(() => document.getElementById('tools')?.scrollIntoView({ block: 'start' }))
  }, [hash])

  const onKey = (e: KeyboardEvent) => {
    const i = tools.findIndex((t) => t.id === active)
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const next = tools[(i + d + tools.length) % tools.length]
    setActive(next.id)
    tabRefs.current[next.id]?.focus()
  }

  const current = tools.find((t) => t.id === active)!

  return (
    <section id="tools" aria-labelledby="tools-title" className="scroll-mt-20 bg-beige/50 py-20 sm:py-32">
      <div className="container-editorial">
        <SectionHeading
          index="07"
          eyebrow="Plan your project"
          id="tools-title"
          title={
            <>
              Plan it with us,
              <br />
              <em className="text-taupe">before we visit.</em>
            </>
          }
          intro={current.intro}
        />

        <div role="tablist" aria-label="Planning tools" onKeyDown={onKey} className="mt-10 grid grid-cols-3 gap-2 sm:mt-14 sm:flex sm:gap-3">
          {tools.map((t) => {
            const on = t.id === active
            const Icon = t.icon
            return (
              <button
                key={t.id}
                ref={(el) => {
                  tabRefs.current[t.id] = el
                }}
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={on}
                aria-controls={t.id}
                tabIndex={on ? 0 : -1}
                onClick={() => setActive(t.id)}
                className={`flex min-h-14 flex-col items-center justify-center gap-1.5 border px-2 py-3 text-[0.75rem] font-semibold uppercase tracking-[0.14em] transition-colors sm:flex-row sm:gap-3 sm:px-5 ${
                  on ? 'border-espresso bg-espresso text-ivory' : 'border-line bg-ivory text-espresso hover:border-espresso/50'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" strokeWidth={1.4} aria-hidden />
                <span className="sm:hidden">{t.short}</span>
                <span className="hidden sm:inline">{t.label}</span>
              </button>
            )
          })}
        </div>

        {tools.map((t) => (
          <div key={t.id} id={t.id} role="tabpanel" aria-labelledby={`tab-${t.id}`} hidden={t.id !== active} className="mt-10 sm:mt-14">
            {t.id === 'style-finder' && <StyleFinder />}
            {t.id === 'moodboard' && <MoodboardBuilder />}
            {t.id === 'budget' && <BudgetEstimator />}
          </div>
        ))}
      </div>
    </section>
  )
}
