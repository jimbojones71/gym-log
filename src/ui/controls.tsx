import { useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { MinusIcon, PlusIcon } from './icons'

const BUTTON_STYLES = {
  go: 'bg-go text-black active:bg-white',
  plain: 'bg-raised text-white active:bg-line',
  outline: 'border-2 border-line text-white active:bg-raised',
  danger: 'border-2 border-line text-danger active:bg-raised',
}

interface ButtonProps extends ComponentProps<'button'> {
  look?: keyof typeof BUTTON_STYLES
  /** Full-width, extra tall: the one main action on a screen. */
  big?: boolean
}

export function Button({ look = 'plain', big, className = '', ...props }: ButtonProps) {
  const size = big ? 'min-h-18 w-full text-2xl font-bold' : 'min-h-12 font-semibold'
  return (
    <button
      type="button"
      className={`flex items-center justify-center gap-2 rounded-xl px-4 disabled:opacity-40 ${size} ${BUTTON_STYLES[look]} ${className}`}
      {...props}
    />
  )
}

/** A 48px square button with an icon. `label` is what a screen reader says. */
export function IconButton({ label, className = '', ...props }: ButtonProps & { label: string }) {
  return <Button aria-label={label} className={`w-12 shrink-0 px-0 ${className}`} {...props} />
}

/** Text input that saves on every keystroke. Blank text is not saved if `required`. */
export function TextField({
  value,
  onSave,
  required,
  multiline,
  ...props
}: {
  value: string
  onSave: (value: string) => void
  required?: boolean
  multiline?: boolean
} & Pick<ComponentProps<'input'>, 'id' | 'placeholder' | 'autoFocus' | 'aria-label'>) {
  // While focused the field shows what was typed, not the value coming back from storage.
  const [draft, setDraft] = useState<string | null>(null)
  const shared = {
    ...props,
    value: draft ?? value,
    className:
      'block min-h-12 w-full rounded-xl border-2 border-line bg-surface px-4 py-2.5 text-lg outline-none placeholder:text-muted focus:border-white',
    onFocus: () => setDraft(value),
    onBlur: () => setDraft(null),
    onChange: (e: { currentTarget: { value: string } }) => {
      const text = e.currentTarget.value
      setDraft(text)
      if (text.trim() || !required) onSave(multiline ? text : text.trim())
    },
  }
  return multiline ? <textarea rows={2} {...shared} className={`${shared.className} field-sizing-content resize-none`} /> : <input type="text" {...shared} />
}

function parseNumber(text: string): number | null {
  const value = Number.parseFloat(text.replace(',', '.'))
  return Number.isFinite(value) && value >= 0 ? value : null
}

/** Keeps repeated 0.1-style steps from turning into 0.30000000000000004. */
export const roundTo = (value: number, places = 3) => Number(value.toFixed(places))

/** Big − and + buttons around a number that can also be typed in. */
export function NumberStepper({
  value,
  onChange,
  step,
  min = 0,
  label,
  unit,
  whole,
  big,
}: {
  value: number | null
  onChange: (value: number | null) => void
  step: number
  min?: number
  label: string
  unit: string
  whole?: boolean
  big?: boolean
}) {
  const [draft, setDraft] = useState<string | null>(null)
  // Saving takes a few milliseconds to come back as `value`. Counting from here
  // means very fast taps still add up.
  const latest = useRef(value)
  useLayoutEffect(() => {
    latest.current = value
  }, [value])
  const bump = (by: number) => {
    setDraft(null)
    latest.current = roundTo(Math.max(min, (latest.current ?? 0) + by))
    onChange(latest.current)
  }
  const height = big ? 'h-16' : 'h-12'
  const width = big ? 'w-22' : 'w-12'
  return (
    <div role="group" aria-label={label} className={`flex items-stretch gap-2 ${big ? 'w-full' : ''}`}>
      <Button className={`${height} ${width} shrink-0 px-0`} aria-label={`Less ${label}`} onClick={() => bump(-step)}>
        <MinusIcon />
      </Button>
      <label
        className={`flex min-w-0 items-baseline justify-center gap-1.5 rounded-xl border-2 border-line bg-black focus-within:border-white ${height} ${big ? 'flex-1' : 'px-2'}`}
      >
        <input
          type="text"
          inputMode="decimal"
          enterKeyHint="done"
          autoComplete="off"
          aria-label={label}
          placeholder="–"
          // Sized to its text, so the unit sits right beside the number.
          className={`field-sizing-content h-full max-w-full min-w-[1ch] bg-transparent text-center font-bold tabular-nums outline-none placeholder:text-muted ${big ? 'text-4xl' : 'text-lg'}`}
          value={draft ?? value ?? ''}
          onFocus={(e) => {
            const input = e.currentTarget
            setDraft(String(value ?? ''))
            // Chrome moves the caret after focus, so select on the next frame.
            requestAnimationFrame(() => input.select())
          }}
          onBlur={() => setDraft(null)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          onChange={(e) => {
            setDraft(e.currentTarget.value)
            const number = parseNumber(e.currentTarget.value)
            onChange(number === null ? null : whole ? Math.round(number) : roundTo(number))
          }}
        />
        <span className={`text-muted ${big ? 'text-xl' : ''}`}>{unit}</span>
      </label>
      <Button className={`${height} ${width} shrink-0 px-0`} aria-label={`More ${label}`} onClick={() => bump(step)}>
        <PlusIcon />
      </Button>
    </div>
  )
}

/** A row of buttons where exactly one is chosen. */
export function Choice<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-2">
      {options.map((option) => {
        const chosen = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={chosen}
            onClick={() => onChange(option.value)}
            className={`min-h-12 flex-1 rounded-xl border-2 px-2 leading-tight font-semibold ${chosen ? 'border-white bg-white text-black' : 'border-line text-white'}`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-bold">{label}</h2>
      {children}
      {hint && <p className="text-muted">{hint}</p>}
    </section>
  )
}
