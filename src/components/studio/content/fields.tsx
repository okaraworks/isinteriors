import { useState, type ReactNode } from 'react'

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="eyebrow">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-ink-soft">{hint}</span>}
    </label>
  )
}

export function TextInput({ value, onChange, ...rest }: { value: string; onChange: (v: string) => void } & Omit<React.ComponentProps<'input'>, 'value' | 'onChange'>) {
  return <input {...rest} value={value} onChange={(e) => onChange(e.target.value)} className="field-input" />
}

export function NumberInput({ value, onChange, step = 1, min = 0, ...rest }: { value: number; onChange: (v: number) => void; step?: number; min?: number } & Omit<React.ComponentProps<'input'>, 'value' | 'onChange' | 'type'>) {
  return (
    <input
      {...rest}
      type="number"
      inputMode="decimal"
      step={step}
      min={min}
      value={Number.isFinite(value) ? value : ''}
      onChange={(e) => onChange(e.target.value === '' ? NaN : Number(e.target.value))}
      className="field-input tabular-nums"
    />
  )
}

/** Card wrapping one editable block, with its own Save button and status line. */
export function EditorCard({ id, title, intro, children, onSave, canSave, dirty }: { id: string; title: string; intro?: ReactNode; children: ReactNode; onSave: () => Promise<void>; canSave: boolean; dirty: boolean }) {
  const [state, setState] = useState<{ kind: 'idle' | 'saving' | 'saved' | 'error'; msg?: string }>({ kind: 'idle' })
  const save = async () => {
    setState({ kind: 'saving' })
    try {
      await onSave()
      setState({ kind: 'saved' })
    } catch (e) {
      setState({ kind: 'error', msg: e instanceof Error ? e.message : 'Could not save.' })
    }
  }
  return (
    <section id={id} aria-labelledby={`${id}-t`} className="scroll-mt-28 border border-line bg-white p-5 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <h2 id={`${id}-t`} className="font-display text-3xl leading-tight">
            {title}
          </h2>
          {intro && <div className="mt-2 text-sm text-ink-soft">{intro}</div>}
        </div>
        <div className="flex items-center gap-4">
          <span role="status" className="text-xs text-ink-soft">
            {state.kind === 'saving' ? 'Saving…' : state.kind === 'saved' && !dirty ? 'Saved — live on the site' : dirty ? 'Unsaved changes' : ''}
          </span>
          <button
            type="button"
            onClick={() => void save()}
            disabled={!canSave || !dirty || state.kind === 'saving'}
            className="bg-espresso px-5 py-3 text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-ivory transition-opacity disabled:cursor-not-allowed disabled:opacity-35"
          >
            Save
          </button>
        </div>
      </div>
      {state.kind === 'error' && (
        <p role="alert" className="mt-4 text-sm text-[#9a3b2e]">
          {state.msg}
        </p>
      )}
      <div className="mt-8">{children}</div>
    </section>
  )
}

export const smallBtn = 'border border-line px-3 py-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.16em] hover:border-espresso disabled:opacity-35 disabled:hover:border-line'
