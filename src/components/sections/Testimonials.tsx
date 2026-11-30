import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { useContent } from '../../content/store'
import { Reveal } from '../ui/Reveal'

/**
 * Shows genuine client testimonials (edited in /studio/content). While the list
 * is empty the section is left out for visitors, so the public site never shows
 * an unfinished placeholder; the studio's setup checklist tracks it instead.
 */
export function Testimonials() {
  const { testimonials } = useContent()
  const [i, setI] = useState(0)
  const t = testimonials[Math.min(i, testimonials.length - 1)]
  if (!testimonials.length) return null

  return (
    <section aria-labelledby="testimonials-title" className="py-20 sm:py-32 lg:py-40">
      <div className="container-editorial">
        <div className="grid gap-12 lg:grid-cols-12">
          <Reveal className="lg:col-span-3">
            <p className="eyebrow flex items-center gap-4">
              <span className="font-display text-sm tracking-normal">09</span>
              <span className="h-px w-10 bg-current opacity-60" aria-hidden />
              Client words
            </p>
            <h2 id="testimonials-title" className="sr-only">
              Testimonials
            </h2>
          </Reveal>
          <div className="lg:col-span-9">
            <span aria-hidden className="block font-display text-[8rem] leading-[0.6] text-taupe/50">
              &ldquo;
            </span>
            <AnimatePresence mode="wait">
              <motion.figure key={i} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.6 }}>
                <blockquote className="font-display text-[clamp(1.8rem,3.4vw,3.4rem)] leading-[1.15]">{t.quote}</blockquote>
                <figcaption className="mt-8 text-[0.75rem] font-semibold uppercase tracking-[0.22em] text-ink-soft">
                  {t.name} — {t.project}
                </figcaption>
              </motion.figure>
            </AnimatePresence>
            {testimonials.length > 1 && (
              <div className="mt-10 flex gap-2">
                {testimonials.map((_, k) => (
                  <button key={k} type="button" onClick={() => setI(k)} aria-label={`Testimonial ${k + 1}`} aria-current={k === i} className="py-4">
                    <span className={`block h-px w-10 ${k === i ? 'bg-espresso' : 'bg-line'}`} />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
