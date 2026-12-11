import { useEffect, useRef, useState } from 'react'
import { ACTUATORS, FEATURE_MAP, type FeatureId, type Level, type TabId } from '../data'
import { useDevice } from '../api/DeviceProvider'
import { api, ApiError } from '../api/client'
import type { FeatureHistory, FeatureStatus, Readings } from '../api/types'
import { Card, Gauge, Label, Portal, Sparkline, StatusBadge, StatusDot, Toggle } from './ui'
import { useSecurity } from '../security'
import { IconLock, IconTrash } from './onboarding/Icons'

const TABS: { id: TabId; label: string; locked: boolean }[] = [
  { id: 'monitoring', label: 'Monitoring', locked: false },
  { id: 'manual', label: 'Manual', locked: true },
  { id: 'otomatisasi', label: 'Otomatisasi', locked: true },
  { id: 'riwayat', label: 'Riwayat', locked: false },
]

function Row({
  name,
  meta,
  children,
}: {
  name: string
  meta?: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-hairline py-4 last:border-0">
      <div>
        <div className="text-sm font-medium">{name}</div>
        {meta && <div className="text-[11px] text-muted-foreground">{meta}</div>}
      </div>
      {children}
    </div>
  )
}

function LockedTab({ onUnlock }: { onUnlock: () => void }) {
  return (
    <Card className="flex flex-col items-center justify-center gap-4 py-20 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-full bg-muted text-muted-foreground">
        <IconLock className="h-6 w-6" />
      </div>
      <div>
        <h3 className="font-display text-xl">Terkunci</h3>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          Kontrol dan jadwal hanya bisa diubah dengan PIN. Melihat data tetap bebas di tab Monitoring.
        </p>
      </div>
      <button
        className="rounded-lg bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        onClick={onUnlock}
      >
        Buka dengan PIN
      </button>
    </Card>
  )
}

// ---- live data helpers ----
/** Live status of one feature; falls back to the static design data until the first poll. */
function useFeature(id: FeatureId) {
  const device = useDevice()
  const live = device.feature(id)
  const f = FEATURE_MAP[id]
  return {
    online: live?.online ?? f.online,
    level: live?.level ?? f.level,
    readings: live?.readings ?? ({} as Readings),
    actuators: live?.actuators ?? ACTUATORS[id].map(() => false),
    live,
  }
}

const num = (v: number | undefined, d = 1) => (v === undefined ? '—' : v.toFixed(d))

// ---- per-feature monitoring content ----
function Monitoring({ id }: { id: FeatureId }) {
  const f = FEATURE_MAP[id]
  const { online } = useFeature(id)
  if (!online) {
    return (
      <Card className="flex flex-col items-center gap-3 py-20 text-center">
        <StatusDot level="offline" />
        <h3 className="font-display text-xl">Alat tidak terjangkau</h3>
        <p className="max-w-md text-sm text-muted-foreground">
          {f.name} tidak merespons di jaringan lokal. Periksa daya alat dan koneksi WiFi router.
        </p>
      </Card>
    )
  }

  if (id === 'air') return <AirMonitoring />
  if (id === 'bioflok') return <BioflokMonitoring />
  if (id === 'hidroponik') return <HidroMonitoring />
  return <SuryaMonitoring />
}

function AirMonitoring() {
  const [kolam, setKolam] = useState<1 | 2>(1)
  const { readings: r, actuators } = useFeature('air')
  const ph = r[`ph${kolam}`] ?? (kolam === 1 ? 6.4 : 7.2)
  const tds = r[`tds${kolam}`] ?? (kolam === 1 ? 600 : 540)
  const phLevel: Level = ph < 6.5 || ph > 8 ? 'warning' : 'normal'
  const tdsLevel: Level = tds > 580 ? 'warning' : 'normal'
  const valveOpen = actuators[kolam - 1]
  const pumpOn = actuators[2]
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Label>Pilih kolam</Label>
        <div className="ml-2 flex gap-1 rounded-lg border border-border bg-surface p-1">
          {[1, 2].map((k) => (
            <button
              key={k}
              onClick={() => setKolam(k as 1 | 2)}
              className={`rounded-md px-4 py-1.5 text-sm transition ${
                kolam === k ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Kolam {k}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6">
          <Gauge value={ph} min={6} max={8.5} unit="pH" label="Keasaman air" level={phLevel} />
        </Card>
        <Card className="p-6">
          <Gauge value={tds} min={200} max={800} unit="ppm" label="TDS terlarut" level={tdsLevel} />
        </Card>
        <Card className="p-6">
          <Gauge value={r.suhu ?? 28.3} min={24} max={32} unit="°C" label="Suhu air" level="normal" />
        </Card>
      </div>
      <Card className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <Label>Aktuator</Label>
          <StatusBadge level="normal" text={valveOpen || pumpOn ? 'Bekerja' : 'Idle'} />
        </div>
        <Row name="Valve ganti air" meta={`Kolam ${kolam} · normally closed`}>
          <StatusBadge level={valveOpen ? 'normal' : 'offline'} text={valveOpen ? 'Terbuka' : 'Tertutup'} />
        </Row>
        <Row name="Pompa sirkulasi" meta={pumpOn ? `Aliran ${num(r.flow)} L/min` : 'Tidak mengalir'}>
          <StatusBadge level={pumpOn ? 'normal' : 'offline'} text={pumpOn ? 'Aktif' : 'Mati'} />
        </Row>
      </Card>
    </div>
  )
}

function BioflokMonitoring() {
  const { readings: r, actuators } = useFeature('bioflok')
  const day = r.cycleDay ?? 2
  const days = r.cycleDays ?? 3
  const valve = (i: number) => (
    <StatusBadge level={actuators[i] ? 'normal' : 'offline'} text={actuators[i] ? 'Buka' : 'Tutup'} />
  )
  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card className="p-6">
          <Label>Siklus fermentasi</Label>
          <div className="mt-4 flex items-end gap-3">
            <span className="font-display text-6xl leading-none">Hari {day}</span>
            <span className="mb-1 text-sm text-muted-foreground">/ {days} hari</span>
          </div>
          <div className="mt-5 flex gap-2">
            {Array.from({ length: days }, (_, i) => i + 1).map((d) => (
              <div key={d} className="flex-1">
                <div className={`h-2 rounded-full ${d <= day ? 'bg-primary' : 'bg-border'}`} />
                <div className="mt-1.5 text-[11px] text-muted-foreground">Hari {d}</div>
              </div>
            ))}
          </div>
          <p className="mt-5 text-sm text-muted-foreground">
            Tabung fermentasi aktif. Dosis molase & probiotik dijadwalkan pukul 06:00 besok.
          </p>
        </Card>
        <Card className="flex flex-col justify-center p-6">
          <Label>Status tabung</Label>
          <div className="mt-4 flex items-center gap-3">
            <StatusDot level="normal" animate />
            <span className="text-lg font-medium">Fermentasi sehat</span>
          </div>
          <div className="mt-4 space-y-1 text-sm text-muted-foreground">
            <div>Suhu tabung · {num(r.tankTemp ?? 30.1)} °C</div>
            <div>Aerasi · aktif</div>
            <div>
              Volume · {r.volume ?? 18} / {r.volumeMax ?? 20} L
            </div>
          </div>
        </Card>
      </div>
      <Card className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <Label>Aktuator</Label>
          <StatusBadge level="normal" text="Otomatis" />
        </div>
        <Row name="Motor stepper — keran dosis" meta={`Posisi saat ini · ${actuators[0] ? 'Terbuka' : 'Tertutup (0°)'}`}>
          <span className="text-sm text-muted-foreground">3 posisi keran</span>
        </Row>
        <Row name="Solenoid valve 1" meta="Jalur molase">
          {valve(1)}
        </Row>
        <Row name="Solenoid valve 2" meta="Jalur probiotik">
          {valve(2)}
        </Row>
        <Row name="Solenoid valve 3" meta="Jalur air">
          {valve(3)}
        </Row>
      </Card>
    </div>
  )
}

function HidroMonitoring() {
  const { readings: r, actuators } = useFeature('hidroponik')
  const on = actuators[0] ?? true
  const mins = r.onMinutesToday ?? 380
  const next = r.nextSwitchSec ?? 432
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
      <Card className="flex flex-col items-center justify-center gap-4 p-8">
        <StatusDot level={on ? 'normal' : 'offline'} animate={on} />
        <span className="font-display text-4xl">Pompa {on ? 'ON' : 'OFF'}</span>
        <p className="text-center text-sm text-muted-foreground">
          Sirkulasi nutrisi berjalan normal. Interval siklus 15 menit hidup / 15 menit mati.
        </p>
      </Card>
      <Card className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <Label>Ringkasan</Label>
          <StatusBadge level="normal" />
        </div>
        <Row name="Debit pompa" meta="Terukur di jalur utama">
          <span className="text-sm">{num(r.flow ?? 8.4)} L/min</span>
        </Row>
        <Row name="Waktu aktif hari ini" meta="Akumulasi">
          <span className="text-sm">
            {Math.floor(mins / 60)}j {mins % 60}m
          </span>
        </Row>
        <Row name="Siklus berikutnya" meta={on ? 'Mati otomatis' : 'Nyala otomatis'}>
          <span className="text-sm tabular-nums">
            dalam {String(Math.floor(next / 60)).padStart(2, '0')}:{String(next % 60).padStart(2, '0')}
          </span>
        </Row>
      </Card>
    </div>
  )
}

function SuryaMonitoring() {
  const { readings: r } = useFeature('surya')
  const battery = Math.round(r.battery ?? 78)
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="p-6">
        <Label>Sumber daya aktif</Label>
        <div className="mt-5 flex gap-3">
          {['Aki', 'Adaptor'].map((s, i) => (
            <div
              key={s}
              className={`flex-1 rounded-lg border p-5 text-center ${
                i === 0 ? 'border-primary bg-primary/8' : 'border-border'
              }`}
            >
              <div className="font-display text-2xl">{s}</div>
              <div className="mt-1 text-[11px] uppercase tracking-widest text-muted-foreground">
                {i === 0 ? 'terpakai' : 'siaga'}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-6">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Kapasitas aki</span>
            <span className="">{battery}%</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-border">
            <div className="h-full rounded-full bg-normal" style={{ width: `${battery}%` }} />
          </div>
        </div>
      </Card>
      <Card className="p-6">
        <Label>Spesifikasi panel</Label>
        <div className="mt-4 divide-y divide-hairline text-sm">
          {[
            ['Daya puncak', '2 × 100 Wp'],
            ['Tegangan sistem', '12 V'],
            ['Kapasitas aki', '2 × 100 Ah'],
            ['Solar charge controller', 'MPPT 30 A'],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between py-3">
              <span className="text-muted-foreground">{k}</span>
              <span>{v}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}

function Manual({ id }: { id: FeatureId }) {
  const device = useDevice()
  const { live, actuators: states } = useFeature(id)
  const stopped = live?.stopped ?? false
  const [busy, setBusy] = useState<number | 'stop' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const run = async (key: number | 'stop', call: () => Promise<FeatureStatus>) => {
    setBusy(key)
    setError(null)
    try {
      device.applyFeature(await call())
    } catch (e) {
      setError(e instanceof ApiError && e.message ? e.message : 'Perintah tidak sampai ke alat. Coba lagi.')
    } finally {
      setBusy(null)
    }
  }
  const setStopped = (v: boolean) => run('stop', () => api.setStopped(id, v))

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-alert/30 bg-alert/10 px-4 py-3 text-sm text-foreground">{error}</div>
      )}
      <Card className="p-6">
        <Label>Kontrol aktuator</Label>
        <div className="mt-2">
          {ACTUATORS[id].map((a, i) => (
            <Row key={a} name={a} meta={busy === i ? 'mengirim…' : states[i] ? 'aktif' : 'nonaktif'}>
              <Toggle
                on={!stopped && states[i]}
                disabled={stopped || busy !== null}
                onChange={(v) => run(i, () => api.setActuator(id, i, v))}
              />
            </Row>
          ))}
        </div>
      </Card>
      <Card className={`p-6 ${stopped ? 'border-alert bg-alert/5' : ''}`}>
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="font-display text-lg">Tombol Darurat</div>
            <p className="text-sm text-muted-foreground">
              {stopped
                ? 'Semua aktuator dihentikan. Reset untuk melanjutkan kontrol.'
                : 'Menghentikan seluruh aktuator seketika.'}
            </p>
          </div>
          {!stopped ? (
            <button
              onClick={() => setStopped(true)}
              disabled={busy !== null}
              className="rounded-lg bg-alert px-6 py-3 text-sm font-bold uppercase tracking-wider text-primary-foreground hover:bg-alert/90"
            >
              STOP
            </button>
          ) : (
            <button
              onClick={() => setStopped(false)}
              disabled={busy !== null}
              className="rounded-lg border border-alert px-6 py-3 text-sm font-medium text-alert hover:bg-alert/10"
            >
              Reset
            </button>
          )}
        </div>
      </Card>
    </div>
  )
}

// ---- Profil pengaturan (preset konfigurasi) ----
interface Param {
  key: string
  label: string
  unit: string
  value: number
  min: number
  max: number
  step: number
}
interface Profile {
  id: string
  name: string
  params: Param[]
}

const PARAM_TEMPLATE: Record<FeatureId, Omit<Param, 'value'>[]> = {
  bioflok: [
    { key: 'valve', label: 'Durasi buka valve', unit: 'menit', min: 1, max: 30, step: 1 },
    { key: 'dosis', label: 'Durasi dosis motor', unit: 'detik', min: 5, max: 120, step: 5 },
    { key: 'jeda', label: 'Jeda antar dosis', unit: 'menit', min: 5, max: 180, step: 5 },
  ],
  air: [
    { key: 'valve', label: 'Durasi buka valve ganti air', unit: 'menit', min: 1, max: 60, step: 1 },
    { key: 'pompa', label: 'Durasi pompa sirkulasi', unit: 'menit', min: 5, max: 120, step: 5 },
    { key: 'ph', label: 'Target pH', unit: '', min: 6, max: 8.5, step: 0.1 },
  ],
  hidroponik: [
    { key: 'on', label: 'Durasi pompa ON', unit: 'menit', min: 1, max: 60, step: 1 },
    { key: 'off', label: 'Durasi pompa OFF', unit: 'menit', min: 1, max: 60, step: 1 },
  ],
  surya: [
    { key: 'ambang', label: 'Ambang alih ke adaptor', unit: '%', min: 10, max: 90, step: 5 },
  ],
}

const DEFAULT_PROFILES: Record<FeatureId, Profile[]> = {
  bioflok: [
    { id: 'p1', name: 'Profil 1 · Standar', params: [{ ...PARAM_TEMPLATE.bioflok[0], value: 5 }, { ...PARAM_TEMPLATE.bioflok[1], value: 30 }, { ...PARAM_TEMPLATE.bioflok[2], value: 60 }] },
    { id: 'p2', name: 'Profil 2 · Hemat air', params: [{ ...PARAM_TEMPLATE.bioflok[0], value: 3 }, { ...PARAM_TEMPLATE.bioflok[1], value: 20 }, { ...PARAM_TEMPLATE.bioflok[2], value: 120 }] },
  ],
  air: [
    { id: 'p1', name: 'Profil 1 · Standar', params: [{ ...PARAM_TEMPLATE.air[0], value: 8 }, { ...PARAM_TEMPLATE.air[1], value: 30 }, { ...PARAM_TEMPLATE.air[2], value: 7.2 }] },
  ],
  hidroponik: [
    { id: 'p1', name: 'Profil 1 · Standar', params: [{ ...PARAM_TEMPLATE.hidroponik[0], value: 15 }, { ...PARAM_TEMPLATE.hidroponik[1], value: 15 }] },
  ],
  surya: [
    { id: 'p1', name: 'Profil 1 · Standar', params: [{ ...PARAM_TEMPLATE.surya[0], value: 40 }] },
  ],
}

function ProfileModal({
  draft,
  onChange,
  onSave,
  onClose,
}: {
  draft: Profile
  onChange: (p: Profile) => void
  onSave: () => void
  onClose: () => void
}) {
  return (
    <Portal>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/50 p-6 backdrop-blur-sm"
        onClick={onClose}
      >
        <div
          className="bfk-rise max-h-[calc(100dvh-3rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-border bg-card p-7 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <h3 className="font-display text-2xl">{draft.id ? 'Ubah profil' : 'Tambah profil'}</h3>
          <p className="mt-1 text-sm text-muted-foreground">Atur parameter untuk preset ini.</p>

          <div className="mt-5 space-y-5">
            <div>
              <Label>Nama profil</Label>
              <input
                value={draft.name}
                autoFocus
                onChange={(e) => onChange({ ...draft, name: e.target.value })}
                placeholder="mis. Profil 1 · Standar"
                className="mt-2 w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm font-medium outline-none focus:border-accent"
              />
            </div>
            {(draft.params ?? []).map((p, i) => (
              <div key={p.key}>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{p.label}</span>
                  <span className="font-medium tabular-nums">
                    {p.value}
                    {p.unit && ` ${p.unit}`}
                  </span>
                </div>
                <input
                  type="range"
                  min={p.min}
                  max={p.max}
                  step={p.step}
                  value={p.value}
                  onChange={(e) =>
                    onChange({
                      ...draft,
                      params: draft.params.map((x, j) => (j === i ? { ...x, value: Number(e.target.value) } : x)),
                    })
                  }
                  className="mt-2 w-full accent-[var(--color-primary)]"
                />
              </div>
            ))}
          </div>

          <div className="mt-7 flex justify-end gap-2">
            <button onClick={onClose} className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted">
              Batal
            </button>
            <button
              onClick={onSave}
              disabled={!draft.name.trim()}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-40"
            >
              Simpan profil
            </button>
          </div>
        </div>
      </div>
    </Portal>
  )
}

function ConfirmDeleteProfile({
  profile,
  active,
  nextName,
  onConfirm,
  onClose,
}: {
  profile: Profile
  active: boolean
  nextName: string
  onConfirm: () => void
  onClose: () => void
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <Portal>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/50 p-6 backdrop-blur-sm"
        onClick={onClose}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="del-title"
      >
        <div
          className="bfk-rise w-full max-w-sm rounded-2xl border border-border bg-card p-7 text-center shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-alert/10 text-alert">
            <IconTrash />
          </div>
          <h3 id="del-title" className="font-display text-2xl">
            Hapus {profile.name}?
          </h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Profil ini akan dihapus dan tidak bisa dikembalikan.
            {active && nextName && (
              <>
                {' '}Karena sedang aktif, <b className="text-foreground">{nextName}</b> akan menjadi profil aktif.
              </>
            )}
          </p>
          <div className="mt-6 flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 rounded-lg border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted"
              autoFocus
            >
              Batal
            </button>
            <button
              onClick={onConfirm}
              className="flex-1 rounded-lg bg-alert px-4 py-2.5 text-sm font-medium text-white hover:bg-alert/90"
            >
              Hapus
            </button>
          </div>
        </div>
      </div>
    </Portal>
  )
}

function ProfilePresets({
  id,
  profiles,
  setProfiles,
  activeId,
  setActiveId,
}: {
  id: FeatureId
  profiles: Profile[]
  setProfiles: React.Dispatch<React.SetStateAction<Profile[]>>
  activeId: string
  setActiveId: (id: string) => void
}) {
  const [editing, setEditing] = useState<Profile | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<Profile | null>(null)

  const startNew = () => {
    const n = profiles.length + 1
    setEditing({
      id: '',
      name: `Profil ${n}`,
      params: PARAM_TEMPLATE[id].map((p) => ({ ...p, value: p.min })),
    })
  }
  const startEdit = (p: Profile) => setEditing({ ...p, params: p.params.map((x) => ({ ...x })) })

  const save = () => {
    if (!editing) return
    if (editing.id) {
      setProfiles((ps) => ps.map((p) => (p.id === editing.id ? editing : p)))
    } else {
      const withId = { ...editing, id: crypto.randomUUID() }
      setProfiles((ps) => [...ps, withId])
      setActiveId(withId.id)
    }
    setEditing(null)
  }
  const remove = (pid: string) => {
    const next = profiles.filter((p) => p.id !== pid)
    if (next.length === 0) return // at least one profile always stays
    setProfiles(next)
    // Deleting the active profile hands "Aktif" to the first one left.
    if (pid === activeId) setActiveId(next[0].id)
    setConfirmDelete(null)
  }

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between">
        <div>
          <Label>Profil pengaturan</Label>
          <p className="mt-1 text-sm text-muted-foreground">
            Simpan beberapa preset parameter, lalu terapkan atau jadwalkan.
          </p>
        </div>
        <button onClick={startNew} className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90">
          + Tambah profil
        </button>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {(profiles ?? []).map((p) => {
          const active = p.id === activeId
          return (
              <div
                key={p.id}
                className={`rounded-2xl border p-4 transition ${
                  active ? 'border-primary bg-primary/8' : 'border-hairline'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-lg">{p.name}</span>
                  {active && <StatusBadge level="normal" text="Aktif" />}
                </div>
                <div className="mt-3 space-y-1.5 text-sm">
                  {(p.params ?? []).map((pr) => (
                    <div key={pr.key} className="flex justify-between">
                      <span className="text-muted-foreground">{pr.label}</span>
                      <span className="tabular-nums">
                        {pr.value}
                        {pr.unit && ` ${pr.unit}`}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex items-center gap-2">
                  {!active && (
                    <button onClick={() => setActiveId(p.id)} className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90">
                      Terapkan
                    </button>
                  )}
                  <button onClick={() => startEdit(p)} className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted">
                    Ubah
                  </button>
                  <button
                    onClick={() => setConfirmDelete(p)}
                    disabled={profiles.length <= 1}
                    title={profiles.length <= 1 ? 'Minimal harus ada satu profil' : `Hapus ${p.name}`}
                    className="ml-auto flex items-center gap-1.5 rounded-lg border border-alert/40 px-3 py-1.5 text-xs font-medium text-alert transition hover:bg-alert/10 disabled:cursor-not-allowed disabled:border-border disabled:text-muted-foreground disabled:opacity-60 disabled:hover:bg-transparent"
                  >
                    <IconTrash className="h-3.5 w-3.5" />
                    Hapus
                  </button>
                </div>
              </div>
            )
          })}
      </div>

      {confirmDelete && (
        <ConfirmDeleteProfile
          profile={confirmDelete}
          active={confirmDelete.id === activeId}
          nextName={profiles.find((p) => p.id !== confirmDelete.id)?.name ?? ''}
          onConfirm={() => remove(confirmDelete.id)}
          onClose={() => setConfirmDelete(null)}
        />
      )}

      {editing && (
        <ProfileModal
          draft={editing}
          onChange={setEditing}
          onSave={save}
          onClose={() => setEditing(null)}
        />
      )}
    </Card>
  )
}

interface SchedEvent {
  id: string
  date: string // YYYY-MM-DD
  start: string
  end: string
  profileId: string
}

const DAY_NAMES = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]

const iso = (y: number, m: number, d: number) =>
  `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`

// Color-coded per profile (assigned by order in the profile list)
const PROFILE_COLORS = ['#1fa3d8', '#e9a723', '#2e8b45', '#c2607a', '#5b6fc7', '#a879c7']

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}
const toHHMM = (min: number) => {
  const c = Math.max(0, Math.min(1440, Math.round(min)))
  return `${String(Math.floor(c / 60)).padStart(2, '0')}:${String(c % 60).padStart(2, '0')}`
}

function TimeRangeSlider({
  start,
  end,
  color,
  segments,
  onChange,
}: {
  start: number
  end: number
  color: string
  segments: { start: number; end: number; color: string }[]
  onChange: (start: number, end: number) => void
}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<'start' | 'end' | null>(null)
  const pct = (min: number) => `${(min / 1440) * 100}%`

  useEffect(() => {
    const move = (clientX: number) => {
      const el = trackRef.current
      const which = dragRef.current
      if (!el || !which) return
      const rect = el.getBoundingClientRect()
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
      const snapped = Math.round((ratio * 1440) / 15) * 15
      if (which === 'start') onChange(Math.min(snapped, end - 15), end)
      else onChange(start, Math.max(snapped, start + 15))
    }
    const onMove = (e: PointerEvent) => move(e.clientX)
    const onUp = () => (dragRef.current = null)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [start, end, onChange])

  return (
    <div className="select-none">
      <div ref={trackRef} className="relative h-9 rounded-lg bg-foreground/5 touch-none">
        {/* Existing schedules (dimmed context) */}
        {segments.map((s, i) => (
          <div
            key={i}
            className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full opacity-30"
            style={{ left: pct(s.start), width: pct(s.end - s.start), background: s.color }}
          />
        ))}
        {/* Active range */}
        <div
          className="absolute top-0 bottom-0 rounded-lg"
          style={{ left: pct(start), width: pct(end - start), background: color, opacity: 0.28 }}
        />
        {(['start', 'end'] as const).map((which) => {
          const val = which === 'start' ? start : end
          return (
            <button
              key={which}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault()
                dragRef.current = which
              }}
              className="absolute top-1/2 h-7 w-3.5 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize rounded-md border-2 border-white shadow-md"
              style={{ left: pct(val), background: color }}
              title={`${which === 'start' ? 'Mark in' : 'Mark out'}: ${toHHMM(val)}`}
            />
          )
        })}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-muted-foreground/70">
        <span>00</span><span>06</span><span>12</span><span>18</span><span>24</span>
      </div>
    </div>
  )
}

function ScheduleCalendar({ profiles }: { profiles: Profile[] }) {
  const today = new Date()
  const nameOf = (pid: string) => profiles.find((p) => p.id === pid)?.name ?? 'Profil dihapus'
  const colorOf = (pid: string) => {
    const i = profiles.findIndex((p) => p.id === pid)
    return i < 0 ? '#8a8f8c' : PROFILE_COLORS[i % PROFILE_COLORS.length]
  }
  const [view, setView] = useState({ y: today.getFullYear(), m: today.getMonth() })
  const [selected, setSelected] = useState(iso(today.getFullYear(), today.getMonth(), today.getDate()))
  const firstId = profiles[0]?.id ?? ''
  const secondId = profiles[1]?.id ?? firstId
  const [events, setEvents] = useState<SchedEvent[]>([
    { id: 'e1', date: iso(today.getFullYear(), today.getMonth(), today.getDate()), start: '06:00', end: '09:00', profileId: firstId },
    { id: 'e2', date: iso(today.getFullYear(), today.getMonth(), today.getDate()), start: '17:00', end: '19:00', profileId: secondId },
  ])
  // form: editId === null → not open; '' → adding new; otherwise editing that id
  const [editId, setEditId] = useState<string | null>(null)
  const [form, setForm] = useState({ start: '06:00', end: '09:00', profileId: firstId })

  const first = new Date(view.y, view.m, 1).getDay()
  const days = new Date(view.y, view.m + 1, 0).getDate()
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  const has = (d: number) => events.some((e) => e.date === iso(view.y, view.m, d))
  const dayEvents = events
    .filter((e) => e.date === selected)
    .sort((a, b) => a.start.localeCompare(b.start))

  const shift = (delta: number) => {
    const m = view.m + delta
    setView({ y: view.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 })
  }
  const openAdd = () => {
    setForm({ start: '06:00', end: '09:00', profileId: firstId })
    setEditId('')
  }
  const openEdit = (e: SchedEvent) => {
    setForm({ start: e.start, end: e.end, profileId: e.profileId })
    setEditId(e.id)
  }
  const save = () => {
    if (editId) {
      setEvents((es) => es.map((e) => (e.id === editId ? { ...e, ...form } : e)))
    } else {
      setEvents((es) => [...es, { id: crypto.randomUUID(), date: selected, ...form }])
    }
    setEditId(null)
  }
  const remove = (eid: string) => setEvents((e) => e.filter((x) => x.id !== eid))
  const adding = editId !== null

  const [, mm, dd] = selected.split('-')
  const selLabel = `${Number(dd)} ${MONTH_NAMES[Number(mm) - 1]}`

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between">
        <Label>Kalender jadwal</Label>
        <div className="flex items-center gap-1">
          <button onClick={() => shift(-1)} className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground transition hover:bg-foreground/5 hover:text-foreground">‹</button>
          <span className="min-w-[128px] text-center text-sm font-medium">{MONTH_NAMES[view.m]} {view.y}</span>
          <button onClick={() => shift(1)} className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground transition hover:bg-foreground/5 hover:text-foreground">›</button>
        </div>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        {/* Month grid */}
        <div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] uppercase tracking-widest text-muted-foreground">
            {DAY_NAMES.map((d) => <div key={d} className="py-1">{d}</div>)}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {cells.map((d, i) => {
              if (d === null) return <div key={i} />
              const date = iso(view.y, view.m, d)
              const isSel = date === selected
              const isToday = date === iso(today.getFullYear(), today.getMonth(), today.getDate())
              return (
                <button
                  key={i}
                  onClick={() => setSelected(date)}
                  className={`relative flex aspect-square items-center justify-center rounded-xl text-sm transition ${
                    isSel
                      ? 'bg-primary text-primary-foreground'
                      : isToday
                        ? 'bg-foreground/5 text-foreground'
                        : 'text-foreground hover:bg-foreground/5'
                  }`}
                >
                  {d}
                  {has(d) && (
                    <span className={`absolute bottom-1.5 h-1 w-1 rounded-full ${isSel ? 'bg-primary-foreground' : 'bg-accent'}`} />
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* Day agenda */}
        <div className="rounded-2xl border border-hairline p-4">
          <div className="flex items-center justify-between">
            <div className="font-display text-lg">{selLabel}</div>
            {!adding && (
              <button
                onClick={openAdd}
                className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
              >
                + Tambah jadwal
              </button>
            )}
          </div>

          {adding && (
            <div className="mt-4 space-y-3 rounded-xl border border-border bg-surface p-3">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <input
                    type="time"
                    value={form.start}
                    onChange={(ev) => setForm((f) => ({ ...f, start: ev.target.value }))}
                    className="rounded-lg border border-border bg-card px-2.5 py-2 text-sm outline-none focus:border-accent"
                  />
                  <span className="text-muted-foreground">–</span>
                  <input
                    type="time"
                    value={form.end}
                    onChange={(ev) => setForm((f) => ({ ...f, end: ev.target.value }))}
                    className="rounded-lg border border-border bg-card px-2.5 py-2 text-sm outline-none focus:border-accent"
                  />
                </div>
              </div>
              <TimeRangeSlider
                start={toMin(form.start)}
                end={toMin(form.end)}
                color={colorOf(form.profileId)}
                segments={dayEvents
                  .filter((e) => e.id !== editId)
                  .map((e) => ({ start: toMin(e.start), end: toMin(e.end), color: colorOf(e.profileId) }))}
                onChange={(s, en) => setForm((f) => ({ ...f, start: toHHMM(s), end: toHHMM(en) }))}
              />
              <div className="flex flex-wrap gap-1.5">
                {profiles.map((p) => {
                  const active = p.id === form.profileId
                  const c = colorOf(p.id)
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, profileId: p.id }))}
                      className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition ${
                        active ? 'border-transparent text-white' : 'border-border text-foreground hover:bg-foreground/5'
                      }`}
                      style={active ? { background: c } : undefined}
                    >
                      <span className="h-2 w-2 rounded-full" style={{ background: c }} />
                      {p.name}
                    </button>
                  )
                })}
              </div>
              {form.end <= form.start && (
                <p className="text-[11px] text-alert">Jam selesai harus setelah jam mulai.</p>
              )}
              <p className="text-[11px] text-muted-foreground">
                Beberapa profil bisa dijadwalkan pada rentang berbeda di hari yang sama.
              </p>
              <div className="flex justify-end gap-2">
                <button onClick={() => setEditId(null)} className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted">Batal</button>
                <button
                  onClick={save}
                  disabled={form.end <= form.start}
                  className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-40"
                >
                  {editId ? 'Simpan perubahan' : 'Tambah'}
                </button>
              </div>
            </div>
          )}

          <div className="mt-4 space-y-2">
            {dayEvents.length === 0 && !adding && (
              <p className="py-6 text-center text-sm text-muted-foreground">Belum ada jadwal di tanggal ini.</p>
            )}
            {dayEvents.map((e) => (
              <div key={e.id} className="group flex items-center gap-3 rounded-xl border border-hairline px-3 py-2.5">
                <span className="h-6 w-1 rounded-full" style={{ background: colorOf(e.profileId) }} />
                <span className="text-sm font-medium tabular-nums">{e.start}–{e.end}</span>
                <span className="h-3 w-px bg-border" />
                <span className="flex-1 text-sm text-muted-foreground">{nameOf(e.profileId)}</span>
                <div className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
                  <button
                    onClick={() => openEdit(e)}
                    className="grid h-7 w-7 place-items-center rounded-lg text-muted-foreground transition hover:bg-foreground/5 hover:text-foreground"
                    title="Ubah"
                  >
                    ✎
                  </button>
                  <button
                    onClick={() => remove(e.id)}
                    className="grid h-7 w-7 place-items-center rounded-lg text-muted-foreground transition hover:bg-alert/10 hover:text-alert"
                    title="Hapus"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Card>
  )
}

// Automation follows the device's control mode (the Otomatis / Manual switch in the
// header); there is no separate on/off here, so the two can never disagree.
function Automation({ id, mode, onAuto }: { id: FeatureId; mode: 'manual' | 'otomatis'; onAuto: () => void }) {
  const enabled = mode === 'otomatis'
  const [profiles, setProfiles] = useState<Profile[]>(DEFAULT_PROFILES[id])
  const [activeId, setActiveId] = useState(DEFAULT_PROFILES[id][0].id)
  return (
    <div className="space-y-6">
      {!enabled && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/40 bg-warning/10 px-5 py-4">
          <p className="text-sm text-foreground">
            <b>Mode manual aktif.</b> Profil dan jadwal di bawah dijeda sampai mode diubah ke Otomatis.
          </p>
          <button
            onClick={onAuto}
            className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
          >
            Ubah ke Otomatis
          </button>
        </div>
      )}
      <div className={enabled ? '' : 'pointer-events-none opacity-45'}>
        <ProfilePresets
          id={id}
          profiles={profiles}
          setProfiles={setProfiles}
          activeId={activeId}
          setActiveId={setActiveId}
        />
      </div>
      <div className={enabled ? '' : 'pointer-events-none opacity-45'}>
        <ScheduleCalendar profiles={profiles} />
      </div>
      <div className={`grid gap-6 lg:grid-cols-2 ${enabled ? '' : 'pointer-events-none opacity-45'}`}>
        <Card className="p-6">
          <Label>Jadwal & siklus</Label>
          <div className="mt-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm">Waktu mulai</span>
              <span className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm">
                06:00
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">
                {id === 'bioflok' ? 'Durasi siklus' : id === 'hidroponik' ? 'Hidup / mati' : 'Interval cek'}
              </span>
              <span className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm">
                {id === 'bioflok' ? '3 hari' : id === 'hidroponik' ? '15 / 15 min' : '30 min'}
              </span>
            </div>
          </div>
        </Card>
        <Card className="p-6">
          <Label>Ambang batas</Label>
          <div className="mt-4 space-y-5">
            {(id === 'air'
              ? [['pH minimum', '6.5'], ['pH maksimum', '8.0'], ['TDS maksimum', '700 ppm']]
              : id === 'bioflok'
                ? [['Suhu tabung maks', '32 °C'], ['Volume minimum', '5 L']]
                : id === 'hidroponik'
                  ? [['Debit minimum', '5 L/min']]
                  : [['Aki minimum', '40%']]
            ).map(([k, v]) => (
              <div key={k}>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{k}</span>
                  <span className="">{v}</span>
                </div>
                <input type="range" className="mt-2 w-full accent-[var(--color-primary)]" defaultValue={60} />
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  )
}

function History({ id }: { id: FeatureId }) {
  const [data, setData] = useState<FeatureHistory | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    setData(null)
    setFailed(false)
    api
      .history(id)
      .then((h) => alive && setData(h))
      .catch(() => alive && setFailed(true))
    return () => {
      alive = false
    }
  }, [id])

  if (failed) {
    return (
      <Card className="flex flex-col items-center gap-3 py-20 text-center">
        <h3 className="font-display text-xl">Riwayat tidak bisa dimuat</h3>
        <p className="max-w-sm text-sm text-muted-foreground">Alat tidak menjawab. Periksa koneksi lalu buka tab ini lagi.</p>
      </Card>
    )
  }
  if (!data) {
    return <Card className="py-20 text-center text-sm text-muted-foreground">Memuat riwayat…</Card>
  }
  // A unit that is offline or newly installed has no history yet: empty state.
  if (data.series.length === 0 && data.logs.length === 0) {
    return (
      <Card className="flex flex-col items-center gap-3 py-20 text-center">
        <div className="grid h-14 w-14 place-items-center rounded-full bg-muted text-2xl text-muted-foreground">
          ◷
        </div>
        <h3 className="font-display text-xl">Belum ada riwayat</h3>
        <p className="max-w-sm text-sm text-muted-foreground">
          Log akan muncul di sini setelah alat mulai merekam data.
        </p>
      </Card>
    )
  }
  const spark = data.series
  const logs = data.logs.map((l) => [l.time, l.msg, l.level] as const)
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
      <Card className="p-6">
        <Label>Tren 24 jam</Label>
        <div className="mt-6">
          <Sparkline data={spark} level={id === 'air' ? 'warning' : 'normal'} />
        </div>
        <div className="mt-3 flex justify-between text-[11px] text-muted-foreground">
          <span>−24j</span>
          <span>sekarang</span>
        </div>
      </Card>
      <Card className="p-6">
        <Label>Log ringkas</Label>
        <div className="mt-2">
          {logs.map(([t, msg, lvl], i) => (
            <Row key={i} name={msg} meta={t}>
              <StatusBadge level={lvl} />
            </Row>
          ))}
        </div>
      </Card>
    </div>
  )
}

export default function FeatureDetail({
  id,
  initialTab = 'monitoring',
  onBack,
}: {
  id: FeatureId
  initialTab?: TabId
  onBack: () => void
}) {
  const meta = FEATURE_MAP[id]
  const device = useDevice()
  const { online, live } = useFeature(id)
  const f = { ...meta, online }
  const [tab, setTab] = useState<TabId>(initialTab)
  const mode = live?.mode ?? 'otomatis'
  const setMode = (m: 'manual' | 'otomatis') =>
    api
      .setMode(id, m)
      .then(device.applyFeature)
      .catch(() => undefined)
  const { unlocked, requirePin } = useSecurity()

  const tabReason: Partial<Record<TabId, string>> = {
    manual: `membuka kontrol Manual ${f.name}`,
    otomatisasi: `membuka Otomatisasi ${f.name}`,
  }
  const openTab = (t: TabId, locked: boolean) => {
    if (locked && !unlocked) {
      requirePin(tabReason[t] ?? 'membuka kontrol', () => setTab(t))
      return
    }
    setTab(t)
  }

  return (
    <div className="space-y-6">
      <button onClick={onBack} className="text-sm text-muted-foreground hover:text-foreground">
        ← Dashboard
      </button>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
        <div>
          <h1 className="font-display text-3xl leading-none sm:text-4xl">{f.name}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{f.subtitle}</p>
        </div>
        <div className="flex items-center gap-5">
          <div className="flex items-center gap-2">
            <StatusDot level={f.online ? 'normal' : 'offline'} animate={f.online} />
            <span className="text-xs uppercase tracking-widest text-muted-foreground">
              {f.online ? 'online' : 'offline'}
            </span>
          </div>
          <div
            className="flex items-center gap-2 rounded-lg border border-border bg-surface p-1"
            title={unlocked ? undefined : 'Mengubah mode memerlukan PIN'}
          >
            {!unlocked && <IconLock className="ml-1.5 h-3.5 w-3.5 text-muted-foreground" />}
            {(['otomatis', 'manual'] as const).map((m) => (
              <button
                key={m}
                onClick={() =>
                  m !== mode && requirePin(`mengubah mode ${f.name} ke ${m}`, () => setMode(m))
                }
                disabled={!f.online}
                className={`rounded-md px-4 py-1.5 text-sm capitalize transition disabled:opacity-40 ${
                  mode === m ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-hairline">
        {TABS.map((t) => {
          const active = tab === t.id
          return (
            <button
              key={t.id}
              onClick={() => openTab(t.id, t.locked)}
              className={`relative flex shrink-0 items-center gap-1.5 px-4 py-3 text-sm transition ${
                active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {t.label}
              {t.locked && !unlocked && <IconLock className="h-3.5 w-3.5" />}
              {active && <span className="absolute inset-x-0 -bottom-px h-0.5 bg-primary" />}
            </button>
          )
        })}
      </div>

      <div className="bfk-rise">
        {tab === 'monitoring' && <Monitoring id={id} />}
        {tab === 'manual' &&
          (unlocked ? <Manual id={id} /> : <LockedTab onUnlock={() => requirePin(tabReason.manual!, () => {})} />)}
        {tab === 'otomatisasi' &&
          (unlocked ? (
            <Automation
              id={id}
              mode={mode}
              onAuto={() => requirePin(`mengubah mode ${f.name} ke otomatis`, () => setMode('otomatis'))}
            />
          ) : (
            <LockedTab onUnlock={() => requirePin(tabReason.otomatisasi!, () => {})} />
          ))}
        {tab === 'riwayat' && <History id={id} />}
      </div>

    </div>
  )
}
