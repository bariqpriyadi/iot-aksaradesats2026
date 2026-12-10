import { ALERTS, FEATURES, type FeatureId } from '../data'
import { useDevice } from '../api/DeviceProvider'
import { DEVICE } from './onboarding/device'
import { Card, Label, StatusBadge, StatusDot } from './ui'

export default function Dashboard({
  onOpen,
  onNotifications,
}: {
  onOpen: (id: FeatureId) => void
  onNotifications: () => void
}) {
  const device = useDevice()
  const status = device.status
  // Live values when the device has answered; the design's static data until then.
  const features = FEATURES.map((f) => {
    const live = status?.features.find((x) => x.id === f.id)
    return live ? { ...f, online: live.online, level: live.level, keyStat: live.keyStat } : f
  })
  const active = (status?.alerts ?? ALERTS).length
  const onlineCount = features.filter((f) => f.online).length
  const syncTime = device.lastSync
    ? device.lastSync.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace('.', ':')
    : '—'
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Label>Beranda · {device.info?.host ?? DEVICE.host}</Label>
          <h1 className="mt-2 font-display text-4xl leading-tight">Selamat pagi, Tambak A</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {onlineCount} dari {features.length} alat online ·{' '}
            {device.connected ? `terakhir tersinkron ${syncTime}` : 'alat tidak menjawab'}
          </p>
        </div>
        {active > 0 && (
          <button
            onClick={onNotifications}
            className="flex items-center gap-3 rounded-lg border border-warning/40 bg-warning/10 px-4 py-2.5 text-sm text-foreground transition hover:bg-warning/15"
          >
            <span className="grid h-6 w-6 place-items-center rounded-full bg-warning text-xs text-primary-foreground">
              {active}
            </span>
            Kondisi perlu perhatian
          </button>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {features.map((f) => (
          <button
            key={f.id}
            onClick={() => onOpen(f.id)}
            className="group text-left"
          >
            <Card className="h-full p-7 transition duration-200 group-hover:-translate-y-0.5 group-hover:shadow-[0_1px_0_rgba(15,39,56,0.03),0_26px_50px_-30px_rgba(15,39,56,0.45)]">
              <div className="flex items-start justify-between">
                <div className="flex items-baseline gap-3">
                  <span className="text-sm text-muted-foreground">{f.index}</span>
                  <div>
                    <h2 className="font-display text-2xl leading-none">{f.name}</h2>
                    <p className="mt-1.5 text-sm text-muted-foreground">{f.subtitle}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusDot level={f.online ? 'normal' : 'offline'} animate={f.online} />
                  <span className="text-[11px] uppercase tracking-widest text-muted-foreground">
                    {f.online ? 'online' : 'offline'}
                  </span>
                </div>
              </div>

              <div className="mt-8 flex items-end justify-between">
                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-display text-5xl leading-none">{f.keyStat.value}</span>
                    <span className="text-sm text-muted-foreground">{f.keyStat.unit}</span>
                  </div>
                  <div className="mt-2 text-[11px] uppercase tracking-widest text-muted-foreground">
                    {f.keyStat.label}
                  </div>
                </div>
                <StatusBadge level={f.level} />
              </div>
            </Card>
          </button>
        ))}
      </div>
    </div>
  )
}
