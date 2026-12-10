import { useEffect, useRef } from 'react'

/** 4-digit PIN field: one real input (paste/backspace friendly) drawn as boxes. */
export default function PinInput({
  value,
  onChange,
  error = false,
  autoFocus = false,
  size = 'md',
  label,
  id,
}: {
  value: string
  onChange: (v: string) => void
  error?: boolean
  autoFocus?: boolean
  size?: 'md' | 'lg'
  label: string
  id: string
}) {
  const ref = useRef<HTMLInputElement>(null)
  // Focus explicitly on mount: the plain autoFocus attribute is not always
  // honoured when the field appears after a button press (e.g. "Ulangi PIN").
  useEffect(() => {
    if (!autoFocus) return
    // Next tick, after the click that revealed this field has finished.
    const t = setTimeout(() => ref.current?.focus(), 0)
    return () => clearTimeout(t)
  }, [autoFocus])
  const box = size === 'lg' ? 'h-16 w-14 text-3xl' : 'h-14 w-12 text-2xl'
  return (
    <div className="relative mx-auto w-fit">
      <div className="flex gap-3" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => {
          const filled = i < value.length
          const current = i === value.length
          return (
            <div
              key={i}
              className={`grid ${box} place-items-center rounded-xl border-2 bg-surface font-bold transition ${
                error ? 'border-alert' : current ? 'border-primary' : filled ? 'border-primary/50' : 'border-border'
              }`}
            >
              {filled ? <span className="h-3 w-3 rounded-full bg-foreground" /> : null}
            </div>
          )
        })}
      </div>
      <input
        ref={ref}
        id={id}
        aria-label={label}
        value={value}
        autoFocus={autoFocus}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={4}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))}
        className="absolute inset-0 h-full w-full cursor-text opacity-0"
      />
    </div>
  )
}

/** Rejects PINs a neighbour would guess first. */
export function weakPinReason(pin: string): string | null {
  if (pin.length < 4) return null
  if (/^(\d)\1{3}$/.test(pin)) return 'Angka sama semua mudah ditebak.'
  const seq = '0123456789012'
  const rev = '9876543210987'
  if (seq.includes(pin) || rev.includes(pin)) return 'Angka berurutan mudah ditebak.'
  if (['2468', '1212', '6969', '2580'].includes(pin)) return 'PIN ini terlalu umum.'
  return null
}
