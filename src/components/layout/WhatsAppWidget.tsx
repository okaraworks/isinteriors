import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUpRight, CalendarCheck, MessageSquareText, Palette, Phone, X, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { PLACEHOLDER } from '../../config/site'
import { useContent } from '../../content/store'
import { whatsappLink, whatsappMessages } from '../../lib/whatsapp'

const options: { label: string; note: string; icon: LucideIcon; message: string }[] = [
  { label: 'Book a site visit', note: 'Arrange a visit to your space', icon: CalendarCheck, message: whatsappMessages.siteVisit },
  { label: 'Ask about a design', note: 'Questions about a collection', icon: Palette, message: 'Hello ISOE Interiors, I have a question about one of your design collections.' },
  { label: 'General enquiry', note: 'Anything else', icon: MessageSquareText, message: whatsappMessages.general },
]

export function WhatsAppIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        fill="currentColor"
        d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"
      />
    </svg>
  )
}

/** Floating WhatsApp contact with pre-written messages (large screens; phones use the bottom action bar). */
export function WhatsAppWidget() {
  const [open, setOpen] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const { whatsapp: wa, phone } = useContent().site
  const configured = whatsappLink('', wa) !== null

  useEffect(() => {
    if (!open) return
    // Move focus into the panel so keyboard and screen-reader users land on the choices.
    requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>('#whatsapp-panel a, #whatsapp-panel button')?.focus())
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const onClick = (e: MouseEvent) => {
      if (panel.current && !panel.current.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('mousedown', onClick)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mousedown', onClick)
    }
  }, [open])

  return (
    <div ref={panel} data-whatsapp="" className="fixed bottom-6 right-6 z-40 hidden print:hidden lg:block">
      <AnimatePresence>
        {open && (
          <motion.div
            id="whatsapp-panel"
            role="dialog"
            aria-label="Chat with the studio on WhatsApp"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="absolute bottom-16 right-0 w-[min(21rem,calc(100vw-2rem))] overflow-hidden border border-line bg-ivory shadow-[0_24px_60px_-30px_rgba(69,56,47,0.45)]"
          >
            <div className="flex items-start gap-4 bg-espresso p-5 text-ivory">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ivory/10 ring-1 ring-ivory/20">
                <WhatsAppIcon className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-2xl leading-tight">Talk to the studio</p>
                <p className="mt-1 text-sm text-ivory/75">Pick a message to start the chat.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="-mr-2 -mt-2 grid h-10 w-10 place-items-center rounded-full text-ivory/80 hover:bg-ivory/10 hover:text-ivory" aria-label="Close">
                <X className="h-5 w-5" strokeWidth={1.5} aria-hidden />
              </button>
            </div>
            <ul className="divide-y divide-line">
              {options.map((o) => {
                const href = whatsappLink(o.message, wa)
                const Icon = o.icon
                const inner = (
                  <>
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-beige text-espresso">
                      <Icon className="h-[18px] w-[18px]" strokeWidth={1.5} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{o.label}</span>
                      <span className="block text-[0.8rem] text-ink-soft">{o.note}</span>
                    </span>
                    {href && <ArrowUpRight className="h-4 w-4 shrink-0 text-taupe-ink transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" strokeWidth={1.5} aria-hidden />}
                  </>
                )
                return (
                  <li key={o.label}>
                    {href ? (
                      <a href={href} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-3 px-5 py-3.5 hover:bg-beige/40">
                        {inner}
                      </a>
                    ) : (
                      <span className="flex items-center gap-3 px-5 py-3.5 opacity-60" aria-disabled>
                        {inner}
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
            {phone && (
              <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className="flex items-center justify-center gap-2 border-t border-line px-5 py-3 text-sm text-ink-soft hover:text-espresso">
                <Phone className="h-4 w-4" strokeWidth={1.5} aria-hidden /> Or call {phone}
              </a>
            )}
            {!configured && <p className="px-5 pb-4 text-xs text-taupe-ink"><span className="placeholder-text">{PLACEHOLDER.whatsapp}</span></p>}
          </motion.div>
        )}
      </AnimatePresence>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="whatsapp-panel"
        aria-label={open ? 'Close WhatsApp options' : 'Chat on WhatsApp'}
        className="flex h-13 w-13 items-center justify-center rounded-full bg-espresso text-ivory shadow-[0_14px_30px_-14px_rgba(69,56,47,0.7)] transition-colors hover:bg-bronze"
      >
        <WhatsAppIcon className="h-6 w-6" />
      </button>
    </div>
  )
}
