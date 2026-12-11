import { useEffect, useState, type PointerEvent } from 'react'
import { FEATURES, type FeatureId } from '../data'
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

  const online = (id: FeatureId) => device.status?.features.find((x) => x.id === id)?.online ?? true

  return (
    <Card className="p-6 sm:p-7">
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-2xl leading-none">Tren 24 jam</h2>
        <p className="text-xs text-muted-foreground">Area berarsir = batas aman · tiap grafik punya satuannya sendiri</p>
      </div>
      <div className="grid gap-x-8 gap-y-7 sm:grid-cols-2 xl:grid-cols-4">
        {items.map((it) => (
          <MiniTrend key={it.id} item={it} online={online(it.id)} onOpen={() => onOpen(it.id)} />
        ))}
      </div>
    </Card>
  )
}

function MiniTrend({ item, online, onOpen }: { item: Item; online: boolean; onOpen: () => void }) {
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
      <div className="min-w-0">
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
  const outside = safe ? last < safe[0] || last > safe[1] : false

  const shown = hover ?? n - 1
  const dot = (i: number) => ({ left: `${(x(i) / W) * 100}%`, top: `${(y(series[i]) / H) * 100}%` })

  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const i = Math.round(((e.clientX - r.left) / r.width) * (n - 1))
    setHover(Math.max(0, Math.min(n - 1, i)))
  }

  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2">
        {header}
        <span className="text-[11px] tabular-nums text-muted-foreground">
          {delta === 0 ? 'stabil' : `${delta > 0 ? '↑' : '↓'} ${fmtNum(Math.abs(delta), unit)}`}
        </span>
      </div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <span className="font-display text-3xl leading-none tabular-nums">{fmtNum(series[shown], unit)}</span>
        <span className="text-xs text-muted-foreground">{unit}</span>
        <span className="ml-auto text-[11px] text-muted-foreground">
          {hover === null ? (outside ? 'di luar batas aman' : 'sekarang') : sampleTime(hover, n)}
        </span>
      </div>

      <div
        className="relative mt-3 h-[72px] cursor-crosshair touch-none"
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={() => setHover(null)}
        role="img"
        aria-label={`${item.name}: ${fmtNum(series[0], unit)} ke ${fmtNum(last, unit)} ${unit} dalam 24 jam`}
      >
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
          <defs>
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
          className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-2 ring-card"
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
