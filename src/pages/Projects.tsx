import { ProjectTile } from '../components/sections/Portfolio'
import { BeforeAfter } from '../components/sections/BeforeAfter'
import { StudioReels } from '../components/sections/StudioReels'
import { PageHero } from '../components/ui/PageHero'
import { Reveal } from '../components/ui/Reveal'
import { Seo } from '../components/ui/Seo'
import { useContent } from '../content/store'
import { MediaView } from '../components/ui/MediaView'
import { conceptBySlug } from '../data/concepts'
import { ButtonLink } from '../components/ui/Button'

export default function Projects() {
  const { projects } = useContent()
  const allSamples = projects.every((p) => p.sample)
  return (
    <>
      <Seo title="Projects" path="/projects" description="Selected residential, commercial and hospitality interior projects by ISOE Interiors." />
      <PageHero
        eyebrow="Portfolio"
        lines={['Selected']}
        accent="projects."
        intro={
          allSamples
            ? "Illustrative case studies showing how we approach homes, workplaces and hospitality. These will be replaced with the studio's completed projects and photography."
            : 'A selection of homes, workplaces and hospitality spaces designed by the studio.'
        }
        crumbs={[{ label: 'Home', to: '/' }, { label: 'Projects' }]}
      />
      <section className="pb-28" aria-label="Projects">
        <div className="container-editorial space-y-28">
          {projects.map((p, i) => {
            const c = conceptBySlug(p.conceptSlug)
            return (
              <article id={p.slug} key={p.slug} className="grid scroll-mt-28 gap-10 lg:grid-cols-12" aria-labelledby={`${p.slug}-t`}>
                <h2 id={`${p.slug}-t`} className="sr-only">
                  {p.title}
                </h2>
                <Reveal className={`lg:col-span-7 ${i % 2 ? 'lg:order-2 lg:col-start-6' : ''}`}>
                  <ProjectTile p={p} aspect="aspect-[16/11]" priority={i === 0} />
                </Reveal>
                <Reveal delay={0.1} className={`lg:col-span-4 ${i % 2 ? 'lg:order-1' : 'lg:col-start-9'} lg:pt-6`}>
                  <dl className="divide-y divide-line border-y border-line text-sm">
                    {[
                      ['Category', p.category],
                      ['Type', p.type],
                      ['Area', p.area],
                      ['Scope', p.scope],
                      ...(c ? [['Design direction', c.name]] : []),
                      ...(p.year && p.year !== 'Sample' ? [['Year', p.year]] : []),
                    ].filter(([, v]) => v).map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-6 py-3">
                        <dt className="text-ink-soft">{k}</dt>
                        <dd className="text-right">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  {c && (
                    <ButtonLink to={`/designs/${c.slug}`} variant="text" className="mt-6">
                      Explore {c.name}
                    </ButtonLink>
                  )}
                </Reveal>
                {p.gallery && p.gallery.length > 0 && (
                  <Reveal className="lg:col-span-12">
                    <ul className="flex snap-x gap-4 overflow-x-auto pb-2" aria-label={`${p.title} gallery`}>
                      {p.gallery.map((m, k) => (
                        <li key={m.url} className="relative aspect-[4/5] w-[min(70vw,20rem)] shrink-0 snap-start overflow-hidden bg-beige">
                          <MediaView media={m} alt={`${p.title}, image ${k + 1}`} sizes="20rem" priority={i === 0 && k === 0} controls={m.type === 'video'} />
                        </li>
                      ))}
                    </ul>
                  </Reveal>
                )}
              </article>
            )
          })}
        </div>
      </section>
      <StudioReels />
      <BeforeAfter />
    </>
  )
}
