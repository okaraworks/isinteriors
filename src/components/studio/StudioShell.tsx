import type { User } from 'firebase/auth'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import { useStudioAuth } from '../../hooks/useStudioAuth'
import { firebaseEnabled } from '../../lib/firebase'
import { copyText } from '../../lib/studioData'
import { Seo } from '../ui/Seo'
import { StudioInstallButton } from '../pwa/InstallPrompt'

/** Studio navigation, grouped the way the studio thinks about its work. */
export const STUDIO_NAV: { group: string; items: { to: string; label: string; hint: string }[] }[] = [
  { group: '', items: [{ to: '/studio', label: 'Overview', hint: 'Key numbers and your to-do list' }] },
  {
    group: 'Content',
    items: [
      { to: '/studio/content', label: 'Website content', hint: 'Contact details, projects, reviews, prices, service areas' },
    ],
  },
  { group: 'Marketing', items: [{ to: '/studio/marketing', label: 'Marketing', hint: 'Banner, playbook, campaigns, newsletter, profile' }] },
  {
    group: 'Clients',
    items: [
      { to: '/studio/inquiries', label: 'Inquiries', hint: 'Site visit and consultation requests' },
      { to: '/studio/mood-images', label: 'AI mood images', hint: 'Rooms visitors imagined on the mood board' },
      { to: '/studio/suppliers', label: 'Suppliers', hint: 'Your private supplier directory' },
    ],
  },
  {
    group: 'Insights',
    items: [
      { to: '/studio/stats', label: 'Site stats', hint: 'Views, popular designs, inquiries over time' },
      { to: '/studio/visitors', label: 'Visitors', hint: 'Where visitors are and what they use' },
    ],
  },
]

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

/** Staff-only frame: sign-in, grouped navigation, and the signed-in admin passed to the page. */
export function StudioShell({ title, intro, preview, children }: { title: string; intro?: ReactNode; preview?: ReactNode; children: (user: User) => ReactNode }) {
  const { user, isAdmin, ready, signIn, signInWithGoogle, signOut } = useStudioAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    try {
      await signIn(email, password)
    } catch {
      setError('Sign-in failed. Check the email and password.')
    }
  }
  const google = async () => {
    setError(null)
    setBusy(true)
    try {
      await signInWithGoogle()
    } catch (e) {
      const code = (e as { code?: string }).code
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return
      setError(code === 'auth/unauthorized-domain' ? 'Google sign-in isn’t allowed on this web address yet. Add it under Firebase → Authentication → Settings → Authorized domains.' : code === 'auth/operation-not-allowed' ? 'Google sign-in is switched off. Turn it on in Firebase → Authentication → Sign-in method → Google.' : 'Google sign-in didn’t work. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const link = ({ isActive }: { isActive: boolean }) =>
    `block shrink-0 whitespace-nowrap px-3 py-2 text-sm transition-colors lg:whitespace-normal ${isActive ? 'bg-espresso text-ivory' : 'text-ink hover:bg-beige/60'}`
  const showApp = (user && isAdmin) || !firebaseEnabled

  return (
    <section className="min-h-[80vh] pt-28 pb-24">
      <Seo title={title} path="/studio" noindex />
      <div className="container-editorial">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
          <div className="flex items-center gap-4">
            <p className="eyebrow">ISOE Studio</p>
            {showApp && <StudioInstallButton />}
          </div>
          {user && (
            <div className="flex items-center gap-3 text-sm">
              {user.photoURL && <img src={user.photoURL} alt="" width={28} height={28} referrerPolicy="no-referrer" className="size-7 rounded-full" />}
              <span className="hidden text-ink-soft sm:inline">{user.displayName || user.email}</span>
              <button className="link-underline" onClick={() => void signOut()}>
                Sign out
              </button>
            </div>
          )}
        </div>

        {firebaseEnabled && !ready && <p className="mt-10 text-sm text-ink-soft">Checking sign-in…</p>}

        {firebaseEnabled && ready && !user && (
          <div className="mx-auto mt-16 max-w-sm text-center">
            <h1 className="font-display text-4xl">Studio sign-in</h1>
            <p className="mt-3 text-sm text-ink-soft">For the ISOE team. Use the Google account the studio has approved.</p>
            <button type="button" onClick={() => void google()} disabled={busy} className="mt-8 flex w-full items-center justify-center gap-3 border border-line bg-white px-5 py-3.5 text-sm font-medium shadow-sm transition hover:border-espresso disabled:opacity-50">
              <GoogleMark /> {busy ? 'Opening Google…' : 'Continue with Google'}
            </button>
            {error && (
              <p role="alert" className="mt-4 text-sm text-[#9a3b2e]">
                {error}
              </p>
            )}
            <details className="mt-8 text-left">
              <summary className="cursor-pointer text-center text-xs text-ink-soft">Use email and password instead</summary>
              <form onSubmit={submit} className="mt-6 space-y-5">
                <label className="block">
                  <span className="eyebrow">Email</span>
                  <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className="field-input" />
                </label>
                <label className="block">
                  <span className="eyebrow">Password</span>
                  <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="field-input" />
                </label>
                <button type="submit" className="w-full bg-espresso px-5 py-3 text-[0.75rem] font-semibold uppercase tracking-[0.18em] text-ivory">
                  Sign in
                </button>
              </form>
            </details>
          </div>
        )}

        {firebaseEnabled && ready && user && !isAdmin && (
          <div className="mx-auto mt-16 max-w-lg text-center">
            <h1 className="font-display text-4xl">Not a studio account yet</h1>
            <p className="mt-3 text-sm text-ink-soft">
              You’re signed in as {user.email}, but this account isn’t on the studio’s admin list. The owner can approve it in Firebase → Firestore → <code>admins</code> → Add document, using this ID:
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <code className="bg-beige/60 px-3 py-2 text-xs">{user.uid}</code>
              <button type="button" className="border border-line px-3 py-1.5 text-[0.75rem] font-semibold uppercase tracking-[0.16em]" onClick={() => void copyText(user.uid).then(setCopied)}>
                {copied ? 'Copied' : 'Copy ID'}
              </button>
            </div>
            <button className="link-underline mt-8 text-sm" onClick={() => void signOut()}>
              Use a different account
            </button>
          </div>
        )}

        {showApp && (
          <div className="mt-6 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10">
            <nav aria-label="Studio" className="overflow-x-auto lg:overflow-visible">
              <div className="flex gap-1 pb-3 lg:sticky lg:top-28 lg:block lg:space-y-6 lg:pb-0">
                {STUDIO_NAV.map((g) => (
                  <div key={g.group || 'home'} className="flex gap-1 lg:block lg:space-y-1">
                    {g.group && <p className="hidden px-3 pb-1 text-[0.75rem] font-semibold uppercase tracking-[0.22em] text-taupe lg:block">{g.group}</p>}
                    {g.items.map((i) => (
                      <NavLink key={i.to} to={i.to} end title={i.hint} className={link}>
                        {i.label}
                      </NavLink>
                    ))}
                  </div>
                ))}
                <div className="hidden border-t border-line pt-4 lg:block">
                  <Link to="/" className="block px-3 py-1 text-xs text-ink-soft hover:text-espresso">
                    ← View the website
                  </Link>
                </div>
              </div>
            </nav>
            <div className="min-w-0">
              <h1 className="mt-4 font-display text-4xl leading-tight sm:text-5xl lg:mt-0">{title}</h1>
              {intro && <div className="mt-2 max-w-2xl text-sm text-ink-soft">{intro}</div>}
              {!firebaseEnabled && (
                <>
                  <p className="mt-8 max-w-2xl border border-dashed border-taupe px-5 py-4 text-sm text-ink-soft">
                    Preview: this build isn’t connected to Firebase, so nothing is saved.{preview ? ' Sample data is shown so you can see the layout.' : ''}
                  </p>
                  {preview && <div className="mt-8">{preview}</div>}
                </>
              )}
              {user && isAdmin && <div className="mt-8">{children(user)}</div>}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
