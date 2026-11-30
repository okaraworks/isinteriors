import { useLocation } from 'react-router'
import { Link } from 'react-router'
import { useContent } from '../../content/store'
import { whatsappLink, whatsappMessages } from '../../lib/whatsapp'
import { WhatsAppIcon } from './WhatsAppWidget'

function PhoneIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        d="M5 3.5h3.2l1.6 4.2-2.1 1.4a11 11 0 0 0 7.2 7.2l1.4-2.1 4.2 1.6V19a1.5 1.5 0 0 1-1.6 1.5A16.5 16.5 0 0 1 3.5 5.1 1.5 1.5 0 0 1 5 3.5Z"
      />
    </svg>
  )
}

/**
 * Phones and small tablets: a slim bar pinned to the bottom of the screen so
 * "Book a site visit", WhatsApp and a call are always one tap away, wherever
 * the visitor is on a long page. Hidden on the booking page and the studio
 * admin, and replaced by the floating WhatsApp button on large screens.
 */
export function MobileActionBar() {
  const { pathname } = useLocation()
  const c = useContent().site
  if (pathname.startsWith('/studio')) return null
  // The booking page pins its own Back / Continue bar on phones; keep the footer clear of it.
  if (pathname.startsWith('/book-a-site-visit')) return <div aria-hidden className="h-[4.75rem] bg-espresso sm:hidden" />
  const wa = whatsappLink(whatsappMessages.siteVisit, c.whatsapp)
  const tel = c.phone ? `tel:${c.phone.replace(/[^\d+]/g, '')}` : null
  const iconBtn = 'flex h-12 w-12 shrink-0 items-center justify-center border border-espresso/25 bg-ivory text-espresso active:bg-beige'

  return (
    <>
      {/* Keeps the footer's last line clear of the bar. */}
      <div aria-hidden className="h-[4.75rem] bg-espresso lg:hidden" />
      <nav
        aria-label="Quick actions"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ivory/95 px-3 pt-2.5 backdrop-blur-md lg:hidden"
        style={{ paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))' }}
      >
        <div className="mx-auto flex max-w-xl gap-2">
          <Link
            to="/book-a-site-visit"
            className="flex h-12 flex-1 items-center justify-center gap-3 bg-espresso text-[0.75rem] font-semibold uppercase tracking-[0.18em] text-ivory active:bg-bronze"
          >
            Book a site visit
          </Link>
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" className={iconBtn} aria-label="Message the studio on WhatsApp">
              <WhatsAppIcon className="h-5 w-5" />
            </a>
          )}
          {tel && (
            <a href={tel} className={iconBtn} aria-label={`Call the studio on ${c.phone}`}>
              <PhoneIcon className="h-5 w-5" />
            </a>
          )}
        </div>
      </nav>
    </>
  )
}
