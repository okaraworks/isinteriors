import { getDesigns } from '../content/designs'
import { Monogram } from '../components/brand/Logo'
import { Seo } from '../components/ui/Seo'
import { MediaView } from '../components/ui/MediaView'
import { Artwork } from '../components/ui/Artwork'
import { site } from '../config/site'
import { useContent } from '../content/store'
import { processSteps, services } from '../data/services'

/**
 * Printable company profile built from live site content. "Download PDF" uses
 * the browser's print dialog (Save as PDF), so it stays free and always current.
 * The intro and highlights are edited in /studio/marketing.
 */
export default function CompanyProfile() {
  const { site: c, projects, testimonials, marketing: m } = useContent()
  const real = projects.filter((p) => !p.sample)
  const shown = (real.length ? real : projects).slice(0, 4)
  const contact = [c.phone && ['Phone', c.phone], c.email && ['Email', c.email], c.whatsapp && ['WhatsApp', `+${c.whatsapp}`], c.address.length && ['Studio', c.address.join(', ')], ['Website', site.url.replace(/^https:\/\//, '')], c.instagram && ['Instagram', `@${c.instagram}`]].filter(Boolean) as [string, string][]

  return (
    <article className="profile-doc bg-ivory pb-24 pt-28 print:p-0">
      <Seo title="Company profile" path="/company-profile" description={`${site.name} company profile: services, approach, selected projects and contacts.`} />
      <div className="container-editorial max-w-5xl print:max-w-none print:px-0">
        <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
          <p className="eyebrow">Company profile</p>
          <button type="button" onClick={() => window.print()} className="bg-espresso px-6 py-3.5 text-[0.75rem] font-semibold uppercase tracking-[0.18em] text-ivory">
            Download PDF / Print
          </button>
        </div>

        {/* Cover */}
        <section className="profile-page mt-10 flex min-h-[70vh] flex-col justify-between border border-line bg-white p-8 sm:p-14 print:mt-0 print:min-h-[257mm] print:border-0">
          <div className="flex items-center gap-4">
            <Monogram className="h-16 w-12 text-espresso" title="ISOE Interiors" />
            <div>
              <p className="font-display text-3xl tracking-[0.18em]">ISOE INTERIORS</p>
              <p className="text-[0.75rem] uppercase tracking-[0.34em] text-ink-soft">Interior design studio</p>
            </div>
          </div>
          <div className="my-12">
            <h1 className="text-display-lg leading-[0.95]">
              Company <em className="text-taupe">profile</em>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-ink-soft">{m.profileIntro ?? site.description}</p>
          </div>
          <div className="relative aspect-[16/7] overflow-hidden bg-beige">
            {shown[0]?.cover ? <MediaView media={shown[0].cover.type === 'video' ? { ...shown[0].cover } : shown[0].cover} alt={shown[0].title} priority /> : <Artwork conceptSlug={getDesigns()[0].slug} alt="Interior" zoom={false} className="h-full w-full" />}
          </div>
        </section>

        {/* About + highlights */}
        <section className="profile-page mt-10 grid gap-10 border border-line bg-white p-8 sm:p-14 lg:grid-cols-2 print:mt-0 print:border-0">
          <div>
            <p className="eyebrow">About the studio</p>
            <p className="mt-5 text-lg leading-relaxed">{site.description}</p>
            {m.profileHighlights.length > 0 && (
              <ul className="mt-8 space-y-3">
                {m.profileHighlights.map((h) => (
                  <li key={h} className="flex gap-3">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-taupe" aria-hidden />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <p className="eyebrow">How we work</p>
            <ol className="mt-5 space-y-5">
              {processSteps.map((s) => (
                <li key={s.n} className="grid grid-cols-[2.5rem_1fr]">
                  <span className="font-display text-taupe">{s.n}</span>
                  <span>
                    <span className="block font-display text-xl">{s.title}</span>
                    <span className="text-sm text-ink-soft">{s.text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Services */}
        <section className="profile-page mt-10 border border-line bg-white p-8 sm:p-14 print:mt-0 print:border-0">
          <p className="eyebrow">Services</p>
          <ul className="mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-2">
            {services.map((s) => (
              <li key={s.slug} className="border-t border-line pt-4">
                <span className="font-display text-xl">{s.title}</span>
                <p className="mt-1 text-sm text-ink-soft">{s.summary}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Projects */}
        <section className="profile-page mt-10 border border-line bg-white p-8 sm:p-14 print:mt-0 print:border-0">
          <p className="eyebrow">Selected projects</p>
          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            {shown.map((p) => (
              <figure key={p.slug}>
                <div className="relative aspect-[4/3] overflow-hidden bg-beige">
                  {p.cover ? <MediaView media={p.cover} alt={p.title} /> : <Artwork conceptSlug={p.conceptSlug || getDesigns()[0].slug} room={p.rooms[0]} alt={p.title} zoom={false} className="h-full w-full" />}
                </div>
                <figcaption className="mt-3">
                  <span className="font-display text-xl">{p.title}</span>
                  {p.sample && <span className="ml-2 text-[0.75rem] uppercase tracking-[0.18em] text-ink-soft">Sample</span>}
                  <span className="block text-sm text-ink-soft">{[p.category, p.type, p.area].filter(Boolean).join(' · ')}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* Testimonials + contact */}
        <section className="profile-page mt-10 grid gap-10 border border-line bg-white p-8 sm:p-14 lg:grid-cols-2 print:mt-0 print:border-0">
          <div>
            <p className="eyebrow">Clients say</p>
            {testimonials.length ? (
              <ul className="mt-5 space-y-6">
                {testimonials.slice(0, 3).map((t) => (
                  <li key={t.quote}>
                    <blockquote className="font-display text-xl leading-snug">&ldquo;{t.quote}&rdquo;</blockquote>
                    <p className="mt-2 text-xs uppercase tracking-[0.18em] text-ink-soft">
                      {t.name}
                      {t.project ? ` · ${t.project}` : ''}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-5 text-sm text-ink-soft">Client references available on request.</p>
            )}
          </div>
          <div>
            <p className="eyebrow">Contact</p>
            <dl className="mt-5 divide-y divide-line border-y border-line text-sm">
              {contact.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-6 py-3">
                  <dt className="text-ink-soft">{k}</dt>
                  <dd className="text-right">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </div>
    </article>
  )
}
