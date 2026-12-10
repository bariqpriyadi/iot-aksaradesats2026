import { createPortal } from 'react-dom'
import type { ReactNode } from 'react'
import type { Level } from '../data'

const LEVEL_STYLE: Record<Level, { dot: string; text: string; bg: string; label: string }> = {
  normal: { dot: 'bg-normal', text: 'text-normal', bg: 'bg-normal/10', label: 'Normal' },
  warning: { dot: 'bg-warning', text: 'text-warning', bg: 'bg-warning/10', label: 'Perhatian' },
  alert: { dot: 'bg-alert', text: 'text-alert', bg: 'bg-alert/10', label: 'Bahaya' },
  offline: { dot: 'bg-offline', text: 'text-offline', bg: 'bg-offline/10', label: 'Offline' },
}

export function StatusDot({ level, animate = false }: { level: Level; animate?: boolean }) {
  const s = LEVEL_STYLE[level]
  return (
    <span className="relative inline-flex h-2.5 w-2.5">
      {animate && level !== 'offline' && (
        <span
          className={`absolute inline-flex h-full w-full rounded-full ${s.dot} opacity-40`}
          style={{ animation: 'bfk-pulse 1.8s ease-in-out infinite' }}
        />
      )}
      <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${s.dot}`} />
    </span>
  )
}

export function StatusBadge({ level, text }: { level: Level; text?: string }) {
  const s = LEVEL_STYLE[level]
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full ${s.bg} px-3 py-1 text-[11px] uppercase tracking-[0.14em] ${s.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {text ?? s.label}
    </span>
  )
}

export function Label({ children }: { children: ReactNode }) {
  return (
    <span className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
      {children}
    </span>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`glass rounded-3xl ${className}`}>{children}</div>
}

export function Toggle({
  on,
  onChange,
  disabled = false,
  danger = false,
}: {
  on: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
  danger?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card ${
        disabled
          ? 'cursor-not-allowed bg-muted'
          : on
            ? danger
              ? 'bg-alert'
              : 'bg-primary'
            : 'bg-border'
      }`}
    >
      <span
        className={`absolute left-0 top-1 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${
          on ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  )
}

const RADIUS = 52
const CIRC = 2 * Math.PI * RADIUS

export function Gauge({
  value,
  min,
  max,
  unit,
  label,
  level,
}: {
  value: number
  min: number
  max: number
  unit: string
  label: string
  level: Level
}) {
  const pct = Math.max(0, Math.min(1, (value - min) / (max - min)))
  const stroke =
    level === 'alert'
      ? 'var(--color-alert)'
      : level === 'warning'
        ? 'var(--color-warning)'
        : level === 'offline'
          ? 'var(--color-offline)'
          : 'var(--color-primary)'
  return (
    <div className="flex flex-col items-center">
      <div className="relative h-40 w-40">
        <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
          <circle cx="64" cy="64" r={RADIUS} fill="none" stroke="var(--color-hairline)" strokeWidth="9" />
          <circle
            cx="64"
            cy="64"
            r={RADIUS}
            fill="none"
            stroke={stroke}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={CIRC}
            strokeDashoffset={CIRC * (1 - pct)}
            style={{ transition: 'stroke-dashoffset 0.7s cubic-bezier(0.4,0,0.2,1)' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-4xl leading-none text-foreground">{value}</span>
          <span className="mt-1 text-xs uppercase tracking-widest text-muted-foreground">
            {unit}
          </span>
        </div>
      </div>
      <span className="mt-3 text-sm text-muted-foreground">{label}</span>
      <span className="text-[11px] text-muted-foreground/70">
        {min} – {max} {unit}
      </span>
    </div>
  )
}

export function Sparkline({
  data,
  level = 'normal',
  width = 220,
  height = 52,
}: {
  data: number[]
  level?: Level
  width?: number
  height?: number
}) {
  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1
  const step = width / (data.length - 1)
  const pts = data.map((v, i) => [i * step, height - ((v - min) / range) * (height - 8) - 4])
  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
  const area = `${line} L${width},${height} L0,${height} Z`
  const stroke =
    level === 'alert'
      ? 'var(--color-alert)'
      : level === 'warning'
        ? 'var(--color-warning)'
        : 'var(--color-primary)'
  const id = `sp-${level}-${data.length}`
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" style={{ height }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="3" fill={stroke} />
    </svg>
  )
}

export function Spinner({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" style={{ animation: 'bfk-spin 0.9s linear infinite' }}>
      <circle cx="22" cy="22" r="18" fill="none" stroke="var(--color-hairline)" strokeWidth="4" />
      <circle
        cx="22"
        cy="22"
        r="18"
        fill="none"
        stroke="var(--color-primary)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray="90"
        strokeDashoffset="60"
      />
    </svg>
  )
}

/**
 * Renders overlays on <body>. Needed because `.glass` uses backdrop-filter, which
 * turns any ancestor card into the containing block for `position: fixed`
 * descendants — modals would otherwise be clipped to (and covered by) cards.
 */
export function Portal({ children }: { children: ReactNode }) {
  return createPortal(children, document.body)
}
