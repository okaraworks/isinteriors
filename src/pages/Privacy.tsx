import { useState } from 'react'
import { PageHero } from '../components/ui/PageHero'
import { Seo } from '../components/ui/Seo'
import { site as siteConfig } from '../config/site'
import { useContent } from '../content/store'
import { CONSENT_KEY } from '../lib/stats'
import { resetTaste } from '../lib/taste'

/**
 * Privacy notice written for Kenya's Data Protection Act, 2019.
 * Have it reviewed by an adviser; contact details come from the studio's content settings.
 */
export default function Privacy() {
  const { site } = useContent()
  const [cleared, setCleared] = useState<string | null>(null)
  const withdraw = () => {
    try {
      localStorage.removeItem(CONSENT_KEY)
      localStorage.removeItem('isoe:source')
      sessionStorage.removeItem('isoe:geo')
    } catch {
      /* storage unavailable */
    }
    resetTaste()
    setCleared('Done. Your choices and saved designs on this device are cleared; the cookie notice will ask again the next time you open the site.')
  }
  const contact = [site.email && `email ${site.email}`, site.phone && `call or WhatsApp ${site.phone}`].filter(Boolean).join(' or ')

  return (
    <>
      <Seo title="Privacy" path="/privacy" />
      <PageHero eyebrow="Privacy notice" lines={['Your details,']} accent="handled with care." crumbs={[{ label: 'Home', to: '/' }, { label: 'Privacy' }]} />
      <section className="pb-28">
        <div className="container-editorial max-w-3xl space-y-6 text-ink-soft [&_h2]:mt-12 [&_h2]:text-3xl [&_h2]:text-espresso [&_li]:ml-5 [&_li]:list-disc">
          <p>
            {siteConfig.name} (“we”) is the data controller for information collected on this website. We handle it in line with Kenya’s Data Protection Act, 2019. This notice explains what we collect, why, and the choices you have.
          </p>

          <h2>When you send an enquiry</h2>
          <p>When you book a site visit or request a consultation we collect what you type: your name, phone number, email, property location and type, preferred date, project description, any photos you upload and, if you choose, the designs you saved while browsing.</p>
          <ul className="space-y-2">
            <li>
              <strong className="text-espresso">Map pin (optional).</strong> If you tap the map or press “Use my current location”, your browser asks your permission first and we store only that one point, rounded to about 10 metres. We never track your location in the background.
            </li>
            <li>
              <strong className="text-espresso">How you found us.</strong> We note the link or website that first brought you here (for example “instagram” or “google.com”). It is kept in your browser for 30 days and is only sent to us with an enquiry you choose to submit.
            </li>
            <li>
              <strong className="text-espresso">Photos</strong> are resized in your browser before upload, which also removes embedded GPS data.
            </li>
          </ul>
          <p>We use this to respond to you, arrange visits, prepare quotes and deliver your project (the lawful basis is taking steps at your request before a contract). We don’t sell your details.</p>

          <h2>Site statistics (only with your consent)</h2>
          <p>If you press “Accept” on the cookie notice, we record each page you view with your device type (mobile, tablet or desktop), browser and operating system, screen size, the referring website, the date and your approximate area (city, region and country). The approximate area is looked up from your network address by GeoJS, a free location service; we do not store your IP address, name or any ID that identifies you. We also record which designs are saved, without saying who saved them.</p>
          <p>With the same consent we may use Microsoft Clarity and Google Analytics for Firebase to understand how pages are used. If you press “Decline”, none of this is collected and the site works the same.</p>

          <h2>Saved designs and taste</h2>
          <p>When you tap ♥ or “Not for me”, or take the style finder, your choices are kept only in this browser so we can order designs to your taste. They aren’t sent to us unless you accepted statistics (as an anonymous count) or include them in an enquiry.</p>

          <h2>Newsletter</h2>
          <p>If you sign up in the footer and tick the consent box, we keep your email and name to send occasional studio news and offers. You can unsubscribe at any time by replying “unsubscribe” or contacting us, and we will delete your address.</p>

          <h2>Who processes data for us</h2>
          <p>We use trusted service providers who process data on our behalf, some outside Kenya, with safeguards for cross-border transfers:</p>
          <ul className="space-y-1">
            <li>Google Firebase (database, hosting, sign-in and analytics)</li>
            <li>Cloudinary (project photos and videos)</li>
            <li>EmailJS or Formspree (enquiry email notifications)</li>
            <li>Cal.com (if you book a consultation through the calendar)</li>
            <li>Microsoft Clarity (only with consent)</li>
            <li>GeoJS (approximate location, only with consent)</li>
            <li>OpenStreetMap (map images, only when you open a map)</li>
            <li>WhatsApp (if you choose to message us there)</li>
            <li>OpenAI, through our own Cloudflare Worker (only the room description you type into the mood board’s AI images tab, to create the image; the studio keeps a copy of the image and description)</li>
          </ul>

          <h2>How long we keep it</h2>
          <p>Enquiries are kept for as long as needed to handle your project and our records, then deleted. Site statistics are kept for up to 24 months. Newsletter details are kept until you unsubscribe.</p>

          <h2>Security</h2>
          <p>Enquiries, newsletter sign-ups and statistics are stored in Google Firebase. Only signed-in studio staff can read them, and the database refuses every other request.</p>

          <h2>Your rights</h2>
          <p>Under the Data Protection Act you can ask to be told what we hold about you and get a copy, have it corrected or deleted, object to or restrict its use, withdraw consent at any time, and complain to the Office of the Data Protection Commissioner (odpc.go.ke).</p>
          <p>{contact ? `To make a request, ${contact}.` : 'To make a request, contact the studio using the details on the booking page.'}</p>

          <h2>Change your choices on this device</h2>
          <p>Withdraw your statistics consent and clear the saved designs and “how you found us” note kept in this browser.</p>
          <button type="button" onClick={withdraw} className="border border-line px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-espresso hover:border-espresso">
            Withdraw consent and clear
          </button>
          {cleared && (
            <p role="status" className="text-sm">
              {cleared}
            </p>
          )}
          <p className="pt-6 text-xs">Last updated November 2026.</p>
        </div>
      </section>
    </>
  )
}
