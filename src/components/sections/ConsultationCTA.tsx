import { Armchair, Layers, PenTool, Ruler, type LucideIcon } from 'lucide-react'
import { useContent } from '../../content/store'
import { processSteps } from '../../data/services'
import { projectPhotos } from '../../lib/studioPhotos'
import { Artwork } from '../ui/Artwork'
import { ButtonLink } from '../ui/Button'
import { Reveal } from '../ui/Reveal'

const stepIcons: LucideIcon[] = [Ruler, PenTool, Layers, Armchair]

export function ConsultationCTA() {
  const photos = projectPhotos(useContent().projects)
  const photo = photos[1] ?? photos[0]
  return (
    <section aria-labelledby="visit-title" className="bg-espresso text-ivory">
      <div className="grid grid-cols-1 lg:grid-cols-2">
        <div className="relative min-h-[46vh] sm:min-h-[60vh] lg:min-h-full">
          {photo ? (
            <Artwork src={photo.src} srcSet={photo.srcSet} sizes="(min-width: 1024px) 50vw, 100vw" alt={photo.alt} zoom={false} className="absolute inset-0" />
          ) : (
            <Artwork conceptSlug="bronze-nocturne" room="living" alt="Low-lit living room in smoked oak and bronze" zoom={false} className="absolute inset-0" />
          )}
        </div>
        <div className="min-w-0 px-[clamp(1rem,5vw,6rem)] py-16 sm:py-32">
          <Reveal>
            <p className="eyebrow flex items-center gap-4 text-beige">
              <span className="font-display text-sm tracking-normal">08</span>
              <span className="h-px w-10 bg-current opacity-60" aria-hidden />
              Begin with a visit
            </p>
            <h2 id="visit-title" className="mt-6 text-display-md">
              We start where
              <br />
              <em className="text-taupe">you live and work.</em>
            </h2>
            <p className="mt-6 max-w-md text-ivory/75">
              Every project begins on site. We measure, photograph and listen, then return with a clear direction and next steps.
            </p>
          </Reveal>
          {/* Phones: a swipeable row of step cards instead of a tall stack of text. */}
          <ol tabIndex={0} aria-label="How a project runs" className="no-scrollbar -mx-[clamp(1rem,5vw,6rem)] mt-10 flex snap-x snap-mandatory gap-3 overflow-x-auto px-[clamp(1rem,5vw,6rem)] sm:mx-0 sm:mt-12 sm:grid sm:grid-cols-2 sm:gap-px sm:overflow-visible sm:bg-ivory/15 sm:px-0">
            {processSteps.map((s, i) => {
              const Icon = stepIcons[i % stepIcons.length]
              return (
                <Reveal as="li" key={s.n} delay={i * 0.06} className="w-[72vw] max-w-xs shrink-0 snap-start border border-ivory/15 bg-espresso p-6 sm:w-auto sm:max-w-none sm:border-0 sm:p-7">
                  <span className="flex items-center justify-between">
                    <span className="grid h-11 w-11 place-items-center rounded-full border border-ivory/25 text-beige">
                      <Icon className="h-5 w-5" strokeWidth={1.4} aria-hidden />
                    </span>
                    <span className="font-display text-lg text-taupe-ink">{s.n}</span>
                  </span>
                  <h3 className="mt-5 text-2xl">{s.title}</h3>
                  <p className="mt-2 text-sm text-ivory/75">{s.text}</p>
                </Reveal>
              )
            })}
          </ol>
          <Reveal className="mt-12 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <ButtonLink to="/book-a-site-visit" className="!bg-ivory !text-espresso hover:!bg-beige">
              Book a Site Visit
            </ButtonLink>
            <ButtonLink to="/book-a-site-visit?type=consultation" variant="light">
              Request a Consultation
            </ButtonLink>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
