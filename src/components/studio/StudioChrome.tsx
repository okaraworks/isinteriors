import type { User } from 'firebase/auth'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Bell,
  BriefcaseBusiness,
  ChartColumn,
  ChevronRight,
  Ellipsis,
  ExternalLink,
  Flag,
  Globe,
  House,
  ImagePlus,
  Inbox,
  LayoutDashboard,
  LayoutGrid,
  Link2,
  LogOut,
  Megaphone,
  Palette,
  PenLine,
  Plus,
  Quote,
  Sparkles,
  Truck,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { Monogram } from '../brand/Logo'
import { firebaseEnabled, getDb } from '../../lib/firebase'
import { StudioInstallButton } from '../pwa/InstallPrompt'

export type NavGroup = { group: string; items: { to: string; label: string; hint: string }[] }

/** Icons for each studio page. Unknown pages fall back to a grid icon. */
const ICONS: Record<string, LucideIcon> = {
  '/studio': LayoutDashboard,
  '/studio/content': PenLine,
  '/studio/designs': Palette,
  '/studio/marketing': Megaphone,
  '/studio/inquiries': Inbox,
  '/studio/mood-images': Sparkles,
  '/studio/suppliers': Truck,
  '/studio/projects': BriefcaseBusiness,
  '/studio/stats': ChartColumn,
  '/studio/visitors': Globe,
}
export const navIcon = (to: string) => ICONS[to] ?? LayoutGrid

/** The "+" menu: the things the studio adds most often, one tap away. */
export const QUICK_ADD: { to: string; label: string; hint: string; icon: LucideIcon }[] = [
  { to: '/studio/projects?new=1', label: 'Start a client project', hint: 'Tasks, orders and payments for a new job', icon: BriefcaseBusiness },
  { to: '/studio/content#projects', label: 'Add portfolio work', hint: 'Photos of finished work for the website', icon: ImagePlus },
  { to: '/studio/content#testimonials', label: 'Add a review', hint: 'Words from a happy client', icon: Quote },
  { to: '/studio/marketing#campaigns', label: 'Start a campaign', hint: 'An offer with ready-to-send text', icon: Megaphone },
  { to: '/studio/marketing#levers', label: 'Site banner', hint: 'News or an offer on every page', icon: Flag },
  { to: '/studio/suppliers', label: 'Add a supplier', hint: 'Your private directory', icon: Truck },
  { to: '/studio/marketing#links', label: 'Make a tracked link', hint: 'See which posts bring clients', icon: Link2 },
]

/** Count of inquiries still waiting for a reply (a single cheap count query). */
export function useNewInquiryCount(enabled: boolean) {
  const [n, setN] = useState<number | null>(firebaseEnabled ? null : 3)
  const { pathname } = useLocation()
  useEffect(() => {
    if (!enabled || !firebaseEnabled) return
    let cancelled = false
    void (async () => {
      try {
        const db = await getDb()
        const { collection, getCountFromServer, query, where } = await import('firebase/firestore')
        const s = await getCountFromServer(query(collection(db, 'inquiries'), where('status', '==', 'new')))
        if (!cancelled) setN(s.data().count)
      } catch {
        /* badge is a nicety; ignore */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [enabled, pathname])
  return n
}

function Badge({ n, className = '' }: { n: number | null; className?: string }) {
  if (!n) return null
  return <span className={`grid min-w-5 place-items-center rounded-full bg-[#b5523b] px-1.5 text-[0.65rem] font-bold leading-5 text-white tabular-nums ${className}`}>{n > 99 ? '99+' : n}</span>
}

function Avatar({ user, size = 'size-9' }: { user: User | null; size?: string }) {
  const name = user?.displayName || user?.email || 'Studio'
  if (user?.photoURL) return <img src={user.photoURL} alt="" referrerPolicy="no-referrer" className={`${size} rounded-full object-cover`} />
  return <span className={`${size} grid place-items-center rounded-full bg-beige text-sm font-semibold text-espresso`}>{name[0]?.toUpperCase()}</span>
}

/** Desktop: icon sidebar (icons only on laptops, icons + labels on wide screens). */
export function StudioSidebar({ nav, user, inbox, onSignOut }: { nav: NavGroup[]; user: User | null; inbox: number | null; onSignOut: () => void }) {
  return (
    <div className="hidden shrink-0 border-r border-line bg-white/80 lg:block">
    <aside className="sticky top-0 z-30 flex h-[100svh] w-[5.25rem] flex-col xl:w-64">
      <Link to="/studio" className="flex items-center gap-3 px-6 pb-6 pt-7" aria-label="ISOE Studio home">
        <Monogram className="h-9 w-9 shrink-0 text-espresso" />
        <span className="hidden leading-tight xl:block">
          <span className="block font-display text-xl">ISOE Studio</span>
          <span className="block text-[0.7rem] uppercase tracking-[0.2em] text-taupe-ink">Admin</span>
        </span>
      </Link>
      <nav aria-label="Studio" className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {nav.map((g) => (
          <div key={g.group || 'home'} className="space-y-1">
            {g.group && <p className="hidden px-3 pb-1 text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-taupe-ink xl:block">{g.group}</p>}
            {g.group && <div className="mx-auto mb-2 h-px w-8 bg-line xl:hidden" aria-hidden />}
            {g.items.map((i) => {
              const Icon = navIcon(i.to)
              return (
                <NavLink
                  key={i.to}
                  to={i.to}
                  end={i.to !== '/studio/projects'}
                  title={`${i.label}: ${i.hint}`}
                  className={({ isActive }) =>
                    `group relative flex items-center justify-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors xl:justify-start ${isActive ? 'bg-espresso text-ivory shadow-sm' : 'text-ink-soft hover:bg-beige/60 hover:text-espresso'}`
                  }
                >
                  <Icon className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />
                  <span className="sr-only xl:not-sr-only">{i.label}</span>
                  {i.to === '/studio/inquiries' && <Badge n={inbox} className="absolute right-1.5 top-1 xl:static xl:ml-auto" />}
                </NavLink>
              )
            })}
          </div>
        ))}
      </nav>
      <div className="hidden px-4 pb-3 xl:block">
        <div className="rounded-2xl border border-line bg-ivory p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-espresso">
            <Sparkles className="size-4" aria-hidden /> Quick links
          </p>
          <div className="mt-3 space-y-1.5 text-sm">
            <Link to="/studio/marketing#playbook" className="flex items-center justify-between rounded-lg bg-white px-3 py-2 hover:text-espresso">
              Growth playbook <ChevronRight className="size-4 text-taupe" aria-hidden />
            </Link>
            <Link to="/studio/content#setup" className="flex items-center justify-between rounded-lg bg-white px-3 py-2 hover:text-espresso">
              Site setup <ChevronRight className="size-4 text-taupe" aria-hidden />
            </Link>
            <Link to="/" className="flex items-center justify-between rounded-lg bg-white px-3 py-2 hover:text-espresso">
              View the website <ExternalLink className="size-4 text-taupe" aria-hidden />
            </Link>
          </div>
          <div className="mt-3">
            <StudioInstallButton />
          </div>
        </div>
      </div>
      <div className="flex items-center justify-center gap-3 border-t border-line px-4 py-4 xl:justify-start">
        <Avatar user={user} />
        <div className="hidden min-w-0 flex-1 xl:block">
          <p className="truncate text-sm font-medium">{user?.displayName || user?.email || 'Preview'}</p>
          {firebaseEnabled && (
            <button type="button" onClick={onSignOut} className="text-xs text-ink-soft hover:text-espresso">
              Sign out
            </button>
          )}
        </div>
      </div>
    </aside>
    </div>
  )
}

/** Desktop top-right actions: quick add, inbox bell. */
export function DesktopActions({ inbox }: { inbox: number | null }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const { pathname, hash } = useLocation()
  useEffect(() => setOpen(false), [pathname, hash])
  useEffect(() => {
    if (!open) return
    const off = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', off)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', off)
      document.removeEventListener('keydown', esc)
    }
  }, [open])
  return (
    <div className="hidden items-center gap-2 lg:flex">
      <Link to="/studio/inquiries" className="relative grid size-11 place-items-center rounded-full border border-line bg-white text-espresso hover:border-espresso" aria-label={`Inquiries${inbox ? `, ${inbox} waiting` : ''}`}>
        <Bell className="size-5" strokeWidth={1.75} aria-hidden />
        <Badge n={inbox} className="absolute -right-1 -top-1" />
      </Link>
      <div ref={ref} className="relative">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" className="flex h-11 items-center gap-2 rounded-full bg-espresso pl-4 pr-5 text-sm font-semibold text-ivory shadow-sm transition hover:bg-[#5a4a3e]">
          <Plus className="size-4" aria-hidden /> New
        </button>
        <AnimatePresence>
          {open && (
            <motion.div role="menu" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15 }} className="absolute right-0 top-full z-40 mt-2 w-80 rounded-2xl border border-line bg-white p-2 shadow-xl">
              <QuickAddList />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

function QuickAddList() {
  return (
    <ul className="grid gap-1">
      {QUICK_ADD.map((q) => (
        <li key={q.to}>
          <Link role="menuitem" to={q.to} className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-ivory">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-beige/70 text-espresso">
              <q.icon className="size-5" strokeWidth={1.75} aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-medium">{q.label}</span>
              <span className="block text-xs text-ink-soft">{q.hint}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Bottom sheet for phones. */
function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    panel.current?.focus()
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('keydown', esc)
      prev?.focus?.()
    }
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <motion.button type="button" aria-label="Close" className="absolute inset-0 bg-espresso/40" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.div
            ref={panel}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            data-lenis-prevent
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 340 }}
            className="absolute inset-x-0 bottom-0 max-h-[85svh] overflow-y-auto rounded-t-3xl bg-white px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl outline-none"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-beige" aria-hidden />
            <div className="mb-2 flex items-center justify-between px-2">
              <p className="font-display text-2xl">{title}</p>
              <button type="button" onClick={onClose} className="grid size-10 place-items-center rounded-full bg-ivory" aria-label="Close">
                <X className="size-5" aria-hidden />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

/** Phones: floating tab bar (Home, Inquiries, Stats, More) and a "+" quick-add button. */
export function StudioBottomBar({ nav, user, inbox, onSignOut }: { nav: NavGroup[]; user: User | null; inbox: number | null; onSignOut: () => void }) {
  const [sheet, setSheet] = useState<'add' | 'more' | null>(null)
  const { pathname, hash } = useLocation()
  useEffect(() => setSheet(null), [pathname, hash])
  const tabs = [
    { to: '/studio', label: 'Home', icon: House },
    { to: '/studio/inquiries', label: 'Inquiries', icon: Inbox },
    { to: '/studio/projects', label: 'Projects', icon: BriefcaseBusiness },
  ]
  const inTabs = tabs.some((t) => t.to === pathname || (t.to === '/studio/projects' && pathname.startsWith('/studio/projects/')))
  const tab = (active: boolean) => `relative flex flex-1 flex-col items-center gap-0.5 rounded-full py-2 text-[0.7rem] font-medium transition-colors ${active ? 'bg-beige/80 text-espresso' : 'text-ink-soft'}`
  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-end gap-3 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        <nav aria-label="Studio" className="flex flex-1 items-center gap-1 rounded-full border border-line bg-white/95 p-1.5 shadow-[0_10px_30px_-10px_rgb(69_56_47/0.35)] backdrop-blur">
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.to !== '/studio/projects'} className={({ isActive }) => tab(isActive)}>
              <t.icon className="size-5" strokeWidth={1.75} aria-hidden />
              {t.label}
              {t.to === '/studio/inquiries' && <Badge n={inbox} className="absolute right-[18%] top-0.5" />}
            </NavLink>
          ))}
          <button type="button" className={tab(!inTabs)} onClick={() => setSheet('more')} aria-haspopup="dialog">
            <Ellipsis className="size-5" strokeWidth={1.75} aria-hidden />
            More
          </button>
        </nav>
        <button type="button" onClick={() => setSheet('add')} aria-haspopup="dialog" aria-label="Add something new" className="grid size-[3.75rem] shrink-0 place-items-center rounded-full bg-espresso text-ivory shadow-[0_10px_30px_-8px_rgb(69_56_47/0.6)] active:scale-95">
          <Plus className="size-7" aria-hidden />
        </button>
      </div>

      <Sheet open={sheet === 'add'} onClose={() => setSheet(null)} title="Add something">
        <QuickAddList />
      </Sheet>

      <Sheet open={sheet === 'more'} onClose={() => setSheet(null)} title="Studio">
        <div className="space-y-4">
          {nav.map((g) => (
            <div key={g.group || 'home'}>
              {g.group && <p className="px-2 pb-1 text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-taupe-ink">{g.group}</p>}
              <ul className="grid gap-1">
                {g.items.map((i) => {
                  const Icon = navIcon(i.to)
                  return (
                    <li key={i.to}>
                      <NavLink to={i.to} end={i.to !== '/studio/projects'} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-2 py-2 ${isActive ? 'bg-ivory' : ''}`}>
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-beige/70 text-espresso">
                          <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium">{i.label}</span>
                          <span className="block text-xs leading-snug text-ink-soft">{i.hint}</span>
                        </span>
                        {i.to === '/studio/inquiries' ? <Badge n={inbox} /> : <ChevronRight className="size-4 text-taupe" aria-hidden />}
                      </NavLink>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-3 border-t border-line px-2 pt-4">
            <Avatar user={user} size="size-8" />
            <span className="min-w-0 flex-1 truncate text-sm">{user?.displayName || user?.email || 'Preview'}</span>
            <Link to="/" className="flex items-center gap-1.5 text-sm text-ink-soft">
              <ExternalLink className="size-4" aria-hidden /> Website
            </Link>
            {firebaseEnabled && (
              <button type="button" onClick={onSignOut} className="flex items-center gap-1.5 text-sm text-ink-soft">
                <LogOut className="size-4" aria-hidden /> Sign out
              </button>
            )}
          </div>
          <div className="px-2">
            <StudioInstallButton />
          </div>
        </div>
      </Sheet>
    </>
  )
}

/** Phones: slim top bar with the monogram and the account avatar. */
export function StudioMobileTop({ user }: { user: User | null }) {
  return (
    <div className="flex items-center justify-between lg:hidden">
      <Link to="/studio" className="flex items-center gap-2.5" aria-label="ISOE Studio home">
        <Monogram className="h-8 w-8 text-espresso" />
        <span className="text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-taupe-ink">Studio</span>
      </Link>
      <Avatar user={user} size="size-9" />
    </div>
  )
}
