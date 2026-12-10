import { ALERTS, FEATURE_MAP, type FeatureId } from '../data'
import { useDevice } from '../api/DeviceProvider'
import { Card, Label, StatusBadge } from './ui'

export default function Notifications({
  onOpen,
}: {
  onOpen: (id: FeatureId) => void
}) {
  const alerts = useDevice().status?.alerts ?? ALERTS
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Label>Global</Label>
        <h1 className="mt-2 font-display text-4xl">Notifikasi</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Urutan kronologis. Ketuk untuk membuka fitur terkait pada tab Monitoring.
        </p>
      </div>
      <div className="space-y-3">
        {alerts.length === 0 && (
          <Card className="p-8 text-center text-sm text-muted-foreground">Tidak ada notifikasi. Semua kondisi normal.</Card>
        )}
        {alerts.map((a) => {
          const f = FEATURE_MAP[a.feature]
          return (
            <button key={a.id} onClick={() => onOpen(a.feature)} className="block w-full text-left">
              <Card className="flex items-start gap-4 p-5 transition hover:bg-surface">
                <span
                  className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                    a.level === 'alert' ? 'bg-alert' : 'bg-warning'
                  }`}
                />
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-medium">{a.title}</span>
                    <StatusBadge level={a.level} />
                  </div>
                  <p className="mt-1.5 text-sm text-muted-foreground">{a.detail}</p>
                  <div className="mt-2 flex items-center gap-3 text-[11px] uppercase tracking-widest text-muted-foreground">
                    <span>{f.name}</span>
                    <span>·</span>
                    <span>{a.time}</span>
                  </div>
                </div>
                <span className="mt-1 text-muted-foreground">→</span>
              </Card>
            </button>
          )
        })}
      </div>
    </div>
  )
}
