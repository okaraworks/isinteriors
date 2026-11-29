import { useId, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { subscribe } from '../../lib/newsletter'

/** Footer sign-up. Explicit opt-in tick, as Kenya's Data Protection Act requires for direct marketing. */
export function NewsletterSignup() {
  const id = useId()
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [state, setState] = useState<{ kind: 'idle' | 'busy' | 'done' | 'error'; msg?: string }>({ kind: 'idle' })
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!consent) return setState({ kind: 'error', msg: 'Please tick the box to agree to receive emails.' })
    setState({ kind: 'busy' })
    try {
      const r = await subscribe(email, '')
      setState({ kind: 'done', msg: r === 'exists' ? 'You’re already on the list — thank you.' : 'Thank you. You’re on the list.' })
      setEmail('')
    } catch (err) {
      setState({ kind: 'error', msg: err instanceof Error && err.message.startsWith('Please') ? err.message : 'Something went wrong. Please try again.' })
    }
  }
  return (
    <form onSubmit={submit} className="max-w-sm" aria-labelledby={`${id}-t`}>
      <p id={`${id}-t`} className="eyebrow text-beige/80">
        Newsletter
      </p>
      <p className="mt-4 text-sm text-ivory/75">New projects, design ideas and the occasional offer. A few emails a year.</p>
      <div className="mt-5 flex border-b border-ivory/30 focus-within:border-ivory">
        <label htmlFor={`${id}-e`} className="sr-only">
          Email address
        </label>
        <input id={`${id}-e`} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email" className="min-w-0 flex-1 bg-transparent py-3 text-sm text-ivory placeholder:text-ivory/40 focus:outline-none" />
        <button type="submit" disabled={state.kind === 'busy'} className="px-2 text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-ivory disabled:opacity-50">
          {state.kind === 'busy' ? 'Sending…' : 'Sign up'}
        </button>
      </div>
      <label className="mt-3 flex items-start gap-2 text-xs text-ivory/70">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-3.5 w-3.5 accent-[#E9DFD1]" />
        <span>
          I agree to receive emails from ISOE Interiors and can unsubscribe at any time. See the{' '}
          <Link to="/privacy" className="link-underline">
            privacy notice
          </Link>
          .
        </span>
      </label>
      <p role="status" className={`mt-3 min-h-[1.25rem] text-xs ${state.kind === 'error' ? 'text-[#f1b9a8]' : 'text-ivory/80'}`}>
        {state.msg}
      </p>
    </form>
  )
}
