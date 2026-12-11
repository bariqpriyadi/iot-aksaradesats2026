import { ALERTS, FEATURE_MAP, type Alert, type FeatureId } from '../data'
import { useDevice } from '../api/DeviceProvider'
import { Card, StatusBadge } from './ui'

/** When an alert happened: the ISO `at` field, else parsed from older text like "10:24 · Hari ini". */
function alertDate(a: Alert, now: Date): Date | null {
  if (a.at) {
    const d = new Date(a.at)
    if (!Number.isNaN(d.getTime())) return d
  }
  const m = /^(\d{1,2})[:.](\d{2})(?:\s*·\s*(.+))?$/.exec(a.time.trim())
  if (!m) return null
  const d = new Date(now)
  d.setHours(Number(m[1]), Number(m[2]), 0, 0)
  if (/kemarin/i.test(m[3] ?? '')) d.setDate(d.getDate() - 1)
  if (d > now) d.setDate(d.getDate() - 1) // a time later than now must be from the day before
  return d
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`

function dayLabel(d: Date, now: Date) {
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (dayKey(d) === dayKey(now)) return 'Hari ini'
  if (dayKey(d) === dayKey(yesterday)) return 'Kemarin'
  return d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })
}

const clock = (d: Date) => d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })

export default function Notifications({ onOpen }: { onOpen: (id: FeatureId) => void }) {
  const status = useDevice().status
  const alerts = status?.alerts ?? ALERTS
  const now = status?.time ? new Date(status.time) : new Date()

  // Newest first. Alerts without a usable time keep their order, after the dated ones.
  const rows = alerts
    .map((a, i) => ({ a, i, at: alertDate(a, now) }))
    .sort((x, y) => (y.at?.getTime() ?? -Infinity) - (x.at?.getTime() ?? -Infinity) || x.i - y.i)

  // Group consecutive rows by day for the "Hari ini" / "Kemarin" headings.
  const groups: { label: string; rows: typeof rows }[] = []
  for (const r of rows) {
    const label = r.at ? dayLabel(r.at, now) : 'Lainnya'
    const g = groups[groups.length - 1]
    if (g && g.label === label) g.rows.push(r)
    else groups.push({ label, rows: [r] })
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="font-display text-4xl">Notifikasi</h1>

      {alerts.length === 0 && (
        <Card className="p-8 text-center text-sm text-muted-foreground">Tidak ada notifikasi. Semua kondisi normal.</Card>
      )}

      {groups.map((g) => (
        <section key={g.label} className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{g.label}</h2>
          {g.rows.map(({ a, at }) => {
            const f = FEATURE_MAP[a.feature]
            return (
              <button key={a.id} onClick={() => onOpen(a.feature)} className="block w-full text-left">
                <Card className="flex items-start gap-4 p-5 transition hover:bg-surface">
                  <span
                    className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${a.level === 'alert' ? 'bg-alert' : 'bg-warning'}`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <span className="font-medium">{a.title}</span>
                        <StatusBadge level={a.level} />
                      </div>
                      <time
                        dateTime={at?.toISOString()}
                        className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums text-foreground"
                      >
                        {at ? clock(at) : a.time}
                      </time>
                    </div>
                    <p className="mt-1.5 text-sm text-muted-foreground">{a.detail}</p>
                    <div className="mt-2 text-[11px] uppercase tracking-widest text-muted-foreground">{f.name}</div>
                  </div>
                  <span className="mt-1 text-muted-foreground">→</span>
                </Card>
              </button>
            )
          })}
        </section>
      ))}
    </div>
  )
}
