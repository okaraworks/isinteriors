/** Shown in place of a page that hasn't been saved for offline use yet. */
export default function OfflinePage() {
  return (
    <section className="flex min-h-[70vh] items-center justify-center px-5 pt-28 pb-24 text-center">
      <div className="max-w-md">
        <p className="eyebrow">You’re offline</p>
        <h1 className="mt-3 font-display text-4xl leading-tight sm:text-5xl">This page needs a connection</h1>
        <p className="mt-4 text-sm text-ink-soft">Check your Wi-Fi or mobile data and try again. Pages you’ve already opened still work offline.</p>
        <button type="button" onClick={() => window.location.reload()} className="mt-8 bg-espresso px-6 py-3 text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-ivory">
          Try again
        </button>
      </div>
    </section>
  )
}
