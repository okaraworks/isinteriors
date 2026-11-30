import { Phone } from 'lucide-react'
import { useContent } from '../content/store'
import { useSearchParams } from 'react-router'
import { SchedulingEmbed } from '../components/forms/SchedulingEmbed'
import { BookingWizard } from '../components/forms/booking/BookingWizard'
import { StudioMap } from '../components/map/StudioMap'
import { Artwork } from '../components/ui/Artwork'
import { PageHero } from '../components/ui/PageHero'
import { Seo } from '../components/ui/Seo'
import { PLACEHOLDER } from '../config/site'
import { WhatsAppIcon } from '../components/layout/WhatsAppWidget'
import { whatsappLink, whatsappMessages } from '../lib/whatsapp'
import { processSteps } from '../data/services'
import { projectPhotos } from '../lib/studioPhotos'

export default function BookVisit() {
  const [params] = useSearchParams()
  const type = params.get('type') === 'consultation' ? 'consultation' : 'site-visit'
  const design = params.get('design') ?? undefined
  const moodboard = (params.get('moodboard') ?? '').split(',').filter(Boolean).slice(0, 12)
  const estimate = params.get('estimate')?.slice(0, 300) ?? undefined
  const { site: c, projects } = useContent()
  const photo = projectPhotos(projects)[1]
  const wa = whatsappLink(whatsappMessages.siteVisit, c.whatsapp)
  const tel = c.phone ? `tel:${c.phone.replace(/[^\d+]/g, '')}` : null

  return (
    <>
      <Seo
        title={type === 'consultation' ? 'Request a Consultation' : 'Book a Site Visit'}
        path="/book-a-site-visit"
        description="Book a site visit or request a design consultation with ISOE Interiors. Share your space, photos and preferred date."
      />
      <PageHero
        eyebrow={type === 'consultation' ? 'Request a consultation' : 'Book a site visit'}
        lines={['Start your']}
        accent="project."
        intro="Five quick steps, about two minutes. Pick your rooms and style, choose a day, and the studio will call to confirm."
        crumbs={[{ label: 'Home', to: '/' }, { label: 'Book a site visit' }]}
      />
      <section className="glass-glow pb-28 sm:pb-36">
        <div className="container-editorial grid grid-cols-1 gap-16 lg:grid-cols-12">
          <div className="min-w-0 space-y-10 sm:space-y-16 lg:col-span-7">
            {(wa || tel) && (
              // Phones: offer the quickest routes before the form, for people who would rather talk.
              <div className="flex items-center justify-between gap-3 border-y border-line py-2 lg:hidden">
                <p className="text-sm text-ink-soft">Rather talk?</p>
                <div className="flex gap-2">
                  {wa && (
                    <a href={wa} target="_blank" rel="noopener noreferrer" className="flex h-11 items-center gap-2 border border-espresso/25 px-3 text-sm font-medium">
                      <WhatsAppIcon className="h-4 w-4" /> WhatsApp
                    </a>
                  )}
                  {tel && (
                    <a href={tel} aria-label={`Call the studio on ${c.phone}`} className="flex h-11 items-center gap-2 border border-espresso/25 px-3 text-sm font-medium">
                      <Phone className="h-4 w-4" strokeWidth={1.6} aria-hidden /> Call
                    </a>
                  )}
                </div>
              </div>
            )}
            {type === 'consultation' && <SchedulingEmbed />}
            <BookingWizard initialType={type} design={design} moodboard={moodboard} estimate={estimate} />
            {type !== 'consultation' && <SchedulingEmbed />}
          </div>
          <div className="lg:col-span-4 lg:col-start-9">
            <div className="lg:sticky lg:top-28">
              <div className="hidden lg:block">
              {photo ? (
                <Artwork src={photo.src} srcSet={photo.srcSet} sizes="30vw" alt={photo.alt} className="aspect-[4/3]" zoom={false} />
              ) : (
                <Artwork conceptSlug={design ?? 'quiet-ivory'} room="vignette" alt="Interior detail" className="aspect-[4/3]" zoom={false} />
              )}
              <h2 className="mt-10 eyebrow">What happens next</h2>
              <ol className="mt-6 space-y-5">
                {processSteps.slice(0, 3).map((s) => (
                  <li key={s.n} className="grid grid-cols-[2.5rem_1fr] gap-2 border-b border-line pb-5">
                    <span className="font-display text-lg text-taupe-ink">{s.n}</span>
                    <span>
                      <span className="block font-display text-2xl">{s.title}</span>
                      <span className="mt-1 block text-sm text-ink-soft">{s.text}</span>
                    </span>
                  </li>
                ))}
              </ol>
              </div>
              <div className="space-y-2 text-sm lg:mt-10">
                <p className="eyebrow">Or contact the studio</p>
                <p>{c.phone ? <a href={`tel:${c.phone.replace(/\s/g, '')}`} className="link-underline">{c.phone}</a> : <span className="placeholder-text text-ink-soft">{PLACEHOLDER.phone}</span>}</p>
                <p>{c.email ? <a href={`mailto:${c.email}`} className="link-underline">{c.email}</a> : <span className="placeholder-text text-ink-soft">{PLACEHOLDER.email}</span>}</p>
              </div>
              <h2 className="mt-10 eyebrow">Find the studio</h2>
              <p className="mt-3 text-sm">{c.address.length ? c.address.join(', ') : <span className="placeholder-text text-ink-soft">{PLACEHOLDER.address[0]}</span>}</p>
              <StudioMap className="mt-5" />
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
