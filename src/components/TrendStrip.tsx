import { useEffect, useState, type PointerEvent } from 'react'
import { FEATURES, type FeatureId, type Level } from '../data'
import { api } from '../api/client'
import type { FeatureHistory } from '../api/types'
import { useDevice } from '../api/DeviceProvider'
import { Card } from './ui'

/*
 * "Tren 24 jam": one small chart per feature, side by side. Each sensor has its
 * own unit (pH, °C, mg/L, …), so every chart keeps its own scale; they are never
 * drawn on one shared axis. Data comes from GET /api/features/:id/history.
 */

const REFRESH_MS = 60_000

// Safe band per unit, shaded behind the line. pH follows the device's status rule
// (below 6.5 = Perhatian), so the band and the dashboard badge agree.
const SAFE: Record<string, [number, number]> = {
  pH: [6.5, 8.5],
  '°C': [24, 32],
  ppm: [200, 800],
  'mg/L': [5, 9],
  '%': [20, 100],
}

type Item = { id: FeatureId; name: string; history: FeatureHistory | null; failed: boolean }

/*
 * How worrying a trend is. Shown with an icon and a label, never colour alone.
 *   watch   - still inside the safe band, but heading for a limit
 *   warning - outside the safe band (or the device itself reports Perhatian)
 *   alert   - far outside the band (or the device reports Bahaya)
 */
type Concern = { level: 'watch' | 'warning' | 'alert'; label: string; detail: string } | null

const LOOKAHEAD_H = 12 // project the recent slope this far ahead
const NEAR = 0.1 // "near a limit" = within 10% of the band width
const FAR = 0.25 // "far outside" = more than 25% of the band width beyond a limit

function assessTrend(series: number[], safe: [number, number] | undefined, deviceLevel?: Level): Concern {
  const n = series.length
  if (n < 2 || !safe) {
    if (deviceLevel === 'alert') return { level: 'alert', label: 'Bahaya', detail: 'Alat melaporkan kondisi bahaya' }
    if (deviceLevel === 'warning') return { level: 'warning', label: 'Perhatian', detail: 'Alat melaporkan perlu perhatian' }
    return null
  }
  const [lo, hi] = safe
  const width = hi - lo
  const last = series[n - 1]
  const beyond = last < lo ? lo - last : last > hi ? last - hi : 0
  const side = last < lo ? 'bawah' : 'atas'

  if (beyond > width * FAR) return { level: 'alert', label: 'Bahaya', detail: `Jauh di ${side} batas aman` }
  if (deviceLevel === 'alert') {
    return { level: 'alert', label: 'Bahaya', detail: beyond > 0 ? `Di ${side} batas aman` : 'Alat melaporkan kondisi bahaya' }
  }
  if (beyond > 0) return { level: 'warning', label: 'Di luar batas', detail: `Di ${side} batas aman` }
  if (deviceLevel === 'warning') return { level: 'warning', label: 'Perhatian', detail: 'Alat melaporkan perlu perhatian' }

  // Inside the band: look at the slope of the last few samples.
  const k = Math.min(3, n - 1)
  const stepH = 24 / (n - 1)
  const slopePerH = (last - series[n - 1 - k]) / (k * stepH)
  const projected = last + slopePerH * LOOKAHEAD_H
  const towardLo = slopePerH < 0 && (projected < lo || last - lo < width * NEAR)
  const towardHi = slopePerH > 0 && (projected > hi || hi - last < width * NEAR)
  if (towardLo) return { level: 'watch', label: 'Mendekati batas', detail: 'Terus turun ke batas bawah' }
  if (towardHi) return { level: 'watch', label: 'Mendekati batas', detail: 'Terus naik ke batas atas' }
  return null
}

const CONCERN_STYLE = {
  watch: { text: 'text-warning', pill: 'bg-warning/10 text-warning', box: 'bg-warning/5 ring-1 ring-warning/30', stroke: 'var(--color-warning)', dot: 'bg-warning' },
  warning: { text: 'text-warning', pill: 'bg-warning/15 text-warning', box: 'bg-warning/8 ring-1 ring-warning/50', stroke: 'var(--color-warning)', dot: 'bg-warning' },
  alert: { text: 'text-alert', pill: 'bg-alert/15 text-alert', box: 'bg-alert/8 ring-1 ring-alert/50', stroke: 'var(--color-alert)', dot: 'bg-alert' },
} as const

function IconWarn({ className = 'h-3 w-3' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
      <path d="M12 9v4M12 17h.01" />
    </svg>
  )
}

const decimals = (unit: string) => (unit === 'ppm' || unit === '%' ? 0 : 1)
const fmtNum = (v: number, unit: string) => v.toFixed(decimals(unit)).replace('.', ',')

/** Samples are evenly spaced over the last 24 h, oldest first. */
function sampleTime(i: number, n: number) {
  const hoursAgo = n > 1 ? ((n - 1 - i) * 24) / (n - 1) : 0
  if (hoursAgo === 0) return 'sekarang'
  const t = new Date(Date.now() - hoursAgo * 3_600_000)
  return t.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace('.', ':')
}

export default function TrendStrip({ onOpen }: { onOpen: (id: FeatureId) => void }) {
  const device = useDevice()
  const [items, setItems] = useState<Item[]>(() =>
    FEATURES.map((f) => ({ id: f.id, name: f.name, history: null, failed: false })),
  )

  useEffect(() => {
    let alive = true
    const load = () =>
      Promise.all(
        FEATURES.map((f) =>
          api.history(f.id).then(
            (h): Item => ({ id: f.id, name: f.name, history: h, failed: false }),
            (): Item => ({ id: f.id, name: f.name, history: null, failed: true }),
          ),
        ),
      ).then((next) => alive && setItems(next))
    load()
    const t = setInterval(load, REFRESH_MS)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [])

  const live = (id: FeatureId) => device.status?.features.find((x) => x.id === id)
  const online = (id: FeatureId) => live(id)?.online ?? true
  const concerns = items.map((it) =>
    it.history && live(it.id)?.online !== false ? assessTrend(it.history.series, SAFE[it.history.unit], live(it.id)?.level) : null,
  )
  const flagged = concerns.filter(Boolean).length

  return (
    <Card className="p-6 sm:p-7">
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-display text-2xl leading-none">Tren 24 jam</h2>
          {flagged > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-warning/15 px-2.5 py-1 text-xs font-medium text-warning">
              <IconWarn />
              {flagged} tren perlu perhatian
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground">Area berarsir = batas aman · tiap grafik punya satuannya sendiri</p>
      </div>
      <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2 xl:grid-cols-4">
        {items.map((it, i) => (
          <MiniTrend key={it.id} item={it} online={online(it.id)} concern={concerns[i]} onOpen={() => onOpen(it.id)} />
        ))}
      </div>
    </Card>
  )
}

function MiniTrend({
  item,
  online,
  concern,
  onOpen,
}: {
  item: Item
  online: boolean
  concern: Concern
  onOpen: () => void
}) {
  const [hover, setHover] = useState<number | null>(null)
  const h = item.history
  const series = h?.series ?? []
  const unit = h?.unit ?? ''

  const header = (
    <button onClick={onOpen} className="text-left text-sm font-medium text-foreground hover:text-primary">
      {item.name}
    </button>
  )

  if (series.length < 2) {
    const msg = !h && !item.failed ? 'Memuat…' : !online ? 'Tidak terjangkau' : item.failed ? 'Gagal dimuat' : 'Belum ada data'
    return (
      <div className="min-w-0 p-3">
        {header}
        <div className="mt-2 grid h-[118px] place-items-center rounded-xl border border-dashed border-border text-xs text-muted-foreground">
          {msg}
        </div>
      </div>
    )
  }

  const n = series.length
  const last = series[n - 1]
  const delta = last - series[0]
  const safe = SAFE[unit]

  // Y domain: data plus the safe band, with room above and below the band so it
  // reads as a zone and a value outside it is visibly outside.
  let lo = Math.min(...series, ...(safe ?? []))
  let hi = Math.max(...series, ...(safe ?? []))
  const pad = (hi - lo || 1) * 0.3
  lo -= pad
  hi += pad
  const W = 100
  const H = 60
  const x = (i: number) => (i / (n - 1)) * W
  const y = (v: number) => H - ((v - lo) / (hi - lo)) * H
  const line = series.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(2)},${y(v).toFixed(2)}`).join(' ')
  const area = `${line} L${W},${H} L0,${H} Z`
  const cs = concern ? CONCERN_STYLE[concern.level] : null
  // Moving toward the bad side gets the status colour on the arrow too.
  const worsening = !!concern && !!safe && (last < safe[0] + (safe[1] - safe[0]) / 2 ? delta < 0 : delta > 0)

  const shown = hover ?? n - 1
  const dot = (i: number) => ({ left: `${(x(i) / W) * 100}%`, top: `${(y(series[i]) / H) * 100}%` })

  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const i = Math.round(((e.clientX - r.left) / r.width) * (n - 1))
    setHover(Math.max(0, Math.min(n - 1, i)))
  }

  return (
    <div className={`min-w-0 rounded-2xl p-3 transition ${cs ? cs.box : ''}`}>
      <div className="flex items-baseline justify-between gap-2">
        {header}
        <span className={`text-[11px] font-medium tabular-nums ${worsening && cs ? cs.text : 'text-muted-foreground'}`}>
          {delta === 0 ? 'stabil' : `${delta > 0 ? '↑' : '↓'} ${fmtNum(Math.abs(delta), unit)}`}
        </span>
      </div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <span className="font-display text-3xl leading-none tabular-nums">{fmtNum(series[shown], unit)}</span>
        <span className="text-xs text-muted-foreground">{unit}</span>
        {hover === null && concern && cs ? (
          <span
            title={concern.detail}
            className={`ml-auto inline-flex shrink-0 items-center gap-1 self-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${cs.pill}`}
          >
            <IconWarn />
            {concern.label}
          </span>
        ) : (
          <span className="ml-auto text-[11px] text-muted-foreground">{hover === null ? 'sekarang' : sampleTime(hover, n)}</span>
        )}
      </div>

      <div
        className="relative mt-3 h-[72px] cursor-crosshair touch-none"
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={() => setHover(null)}
        role="img"
        aria-label={`${item.name}: ${fmtNum(series[0], unit)} ke ${fmtNum(last, unit)} ${unit} dalam 24 jam${concern ? `. ${concern.label}: ${concern.detail}` : ''}`}
      >
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
          <defs>
            {safe && (
              <clipPath id={`out-${item.id}`}>
                <rect x="-1" y="-10" width={W + 2} height={y(safe[1]) + 10} />
                <rect x="-1" y={y(safe[0])} width={W + 2} height={H - y(safe[0]) + 10} />
              </clipPath>
            )}
            <linearGradient id={`tr-${item.id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.16" />
              <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {safe && (
            <rect x="0" width={W} y={y(safe[1])} height={y(safe[0]) - y(safe[1])} fill="var(--color-normal)" opacity="0.09" />
          )}
          <path d={area} fill={`url(#tr-${item.id})`} />
          <path
            d={line}
            fill="none"
            stroke="var(--color-primary)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          {safe && cs && (
            <path
              d={line}
              fill="none"
              stroke={cs.stroke}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              clipPath={`url(#out-${item.id})`}
            />
          )}
          {hover !== null && (
            <line
              x1={x(hover)}
              x2={x(hover)}
              y1="0"
              y2={H}
              stroke="var(--color-muted-foreground)"
              strokeWidth="1"
              strokeDasharray="2 3"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
        {/* Dots are HTML so they stay round while the SVG stretches. */}
        <span
          className={`pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card ${
            hover === null && cs ? cs.dot : 'bg-primary'
          }`}
          style={dot(shown)}
        />
      </div>

      <div className="mt-1.5 flex justify-between text-[10px] text-muted-foreground">
        <span>24 jam lalu</span>
        {safe && (
          <span>
            aman {fmtNum(safe[0], unit)}–{fmtNum(safe[1], unit)}
          </span>
        )}
        <span>sekarang</span>
      </div>
      {concern && cs && <p className={`mt-1 text-[11px] font-medium ${cs.text}`}>{concern.detail}</p>}

      <table className="sr-only">
        <caption>{item.name}, 24 jam terakhir</caption>
        <tbody>
          {series.map((v, i) => (
            <tr key={i}>
              <th scope="row">{sampleTime(i, n)}</th>
              <td>
                {fmtNum(v, unit)} {unit}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
