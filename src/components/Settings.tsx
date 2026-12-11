import { useState, type ReactNode } from 'react'
import { FEATURES } from '../data'
import { Card, Label, Portal, StatusDot, Toggle } from './ui'
import PinInput, { weakPinReason } from './PinInput'
import { useSecurity, type NetConfig } from '../security'
import { DEVICE, fmt } from './onboarding/device'
import { useDevice } from '../api/DeviceProvider'
import { BUILD_INFO } from '../config'
import { ApiError } from '../api/client'
import NotifySettings from './NotifySettings'
import { IconLock, IconRouter, IconShield, IconUnlock, IconWifi } from './onboarding/Icons'

function Row({ title, desc, children }: { title: ReactNode; desc: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-b border-hairline py-4 last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="text-sm font-medium">{title}</div>
        <div className="text-sm text-muted-foreground">{desc}</div>
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  )
}

const outline = 'rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted'

function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <Portal>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-sm"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
      >
        <div
          className="bfk-rise w-full max-w-sm rounded-2xl border border-border bg-card p-7 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <h3 className="text-center font-display text-2xl">{title}</h3>
          {children}
        </div>
      </div>
    </Portal>
  )
}

function ChangePinModal({ onSave, onClose }: { onSave: (pin: string) => void; onClose: () => void }) {
  const [first, setFirst] = useState('')
  const [confirm, setConfirm] = useState('')
  const [stage, setStage] = useState<'new' | 'confirm'>('new')
  const weak = weakPinReason(first)
  const mismatch = confirm.length === 4 && confirm !== first
  return (
    <Modal title={stage === 'new' ? 'PIN baru' : 'Ulangi PIN baru'} onClose={onClose}>
      <p className="mt-2 text-center text-sm text-muted-foreground">
        {stage === 'new' ? '4 angka. Hindari tanggal lahir atau angka berurutan.' : 'Ketik sekali lagi untuk memastikan.'}
      </p>
      <div className="mt-6">
        {stage === 'new' ? (
          <PinInput id="pin-new" label="PIN baru" value={first} onChange={setFirst} error={!!weak} autoFocus />
        ) : (
          <PinInput
            id="pin-confirm"
            label="Ulangi PIN baru"
            value={confirm}
            onChange={(v) => {
              setConfirm(v)
              if (v.length === 4 && v === first) onSave(first)
            }}
            error={mismatch}
            autoFocus
          />
        )}
      </div>
      <p className={`mt-3 min-h-5 text-center text-sm ${weak || mismatch ? 'text-alert' : 'text-muted-foreground'}`}>
        {stage === 'new' ? weak ?? '' : mismatch ? 'PIN tidak sama. Coba lagi.' : ''}
      </p>
      <div className="mt-4 flex gap-2">
        <button className={`${outline} flex-1`} onClick={stage === 'new' ? onClose : () => (setStage('new'), setConfirm(''))}>
          {stage === 'new' ? 'Batal' : 'Kembali'}
        </button>
        {stage === 'new' && (
          <button
            className="flex-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-40"
            disabled={first.length < 4 || !!weak}
            onClick={() => setStage('confirm')}
          >
            Lanjut
          </button>
        )}
      </div>
    </Modal>
  )
}

function ApPassModal({ onSave, onClose }: { onSave: (p: string) => void; onClose: () => void }) {
  const [v, setV] = useState('')
  const [show, setShow] = useState(false)
  return (
    <Modal title="Password WiFi alat" onClose={onClose}>
      <p className="mt-2 text-center text-sm text-muted-foreground">
        Password di stiker tidak berlaku lagi setelah diganti. Catat password baru.
      </p>
      <div className="relative mt-5">
        <input
          type={show ? 'text' : 'password'}
          value={v}
          onChange={(e) => setV(e.target.value)}
          placeholder="Minimal 8 karakter"
          autoFocus
          className="h-12 w-full rounded-lg border border-border bg-surface px-4 pr-20 text-base outline-none focus:border-accent"
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-1 top-1 h-10 rounded-md px-3 text-sm font-medium text-primary hover:bg-muted"
        >
          {show ? 'Sembunyi' : 'Lihat'}
        </button>
      </div>
      <div className="mt-5 flex gap-2">
        <button className={`${outline} flex-1`} onClick={onClose}>
          Batal
        </button>
        <button
          className="flex-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-40"
          disabled={v.length < 8}
          onClick={() => onSave(v)}
        >
          Simpan
        </button>
      </div>
    </Modal>
  )
}

export default function Settings({
  onReset,
  net,
  onNetChange,
}: {
  onReset: () => void
  net: NetConfig
  onNetChange: (n: NetConfig) => void
}) {
  const sec = useSecurity()
  const device = useDevice()
  const devices = FEATURES.map((f) => ({ ...f, online: device.feature(f.id)?.online ?? f.online }))
  const [confirming, setConfirming] = useState<string | null>(null)
  const [modal, setModal] = useState<'pin' | 'ap' | null>(null)
  const [saved, setSaved] = useState<string | null>(null)

  const flash = (m: string) => {
    setSaved(m)
    setTimeout(() => setSaved(null), 2500)
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <Label>Global</Label>
        <h1 className="mt-2 font-display text-4xl">Pengaturan</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Melihat halaman ini bebas, tetapi setiap perubahan memerlukan PIN.
        </p>
      </div>

      {saved && (
        <div className="bfk-rise rounded-xl border border-normal/30 bg-normal/10 px-4 py-3 text-sm text-foreground">{saved}</div>
      )}

      <Card className="p-6">
        <Label>Keamanan</Label>
        <div className="mt-2">
          <Row
            title={
              <span className="flex items-center gap-2">
                {sec.unlocked ? <IconUnlock className="h-4 w-4 text-warning" /> : <IconLock className="h-4 w-4 text-normal" />}
                Kontrol {sec.unlocked ? 'sedang terbuka' : 'terkunci'}
              </span>
            }
            desc={
              sec.unlocked
                ? `Terkunci sendiri dalam ${fmt(sec.secondsLeft)}. Kunci sekarang jika HP dipinjam orang lain.`
                : 'Pompa, pakan, jadwal, dan pengaturan aman dari perubahan tanpa PIN.'
            }
          >
            {sec.unlocked ? (
              <button className={outline} onClick={sec.lock}>
                Kunci sekarang
              </button>
            ) : (
              <button className={outline} onClick={() => sec.requirePin('membuka kontrol', () => {})}>
                Buka dengan PIN
              </button>
            )}
          </Row>
          <Row
            title={
              <span className="flex items-center gap-2">
                PIN kontrol
                {sec.isDefaultPin && (
                  <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-semibold text-warning">
                    masih PIN bawaan
                  </span>
                )}
              </span>
            }
            desc="Melindungi semua kontrol, jadwal, dan pengaturan. Monitoring tetap bebas dilihat."
          >
            <button className={outline} onClick={() => sec.requirePin('mengubah PIN', () => setModal('pin'))}>
              Ubah PIN
            </button>
          </Row>
          <Row
            title="Lupa PIN"
            desc="Tahan tombol SETUP di alat 10 detik untuk membuat PIN baru. Harus dilakukan di lokasi, jadi tidak bisa dari jauh."
          />
        </div>
      </Card>

      <Card className="p-6">
        <Label>Jaringan</Label>
        <p className="mt-2 text-sm text-muted-foreground">
          Alat bisa dibuka lewat dua jalan. Jika satu mati, pakai jalan lainnya.
        </p>
        <div className="mt-2">
          <Row
            title={
              <span className="flex items-center gap-2">
                <IconRouter className="h-4 w-4 text-primary" /> WiFi lokasi (router)
              </span>
            }
            desc={
              net.mode === 'router' && net.ssid ? (
                <>
                  {net.ssid} · 2,4 GHz · buka <span className="text-foreground">{DEVICE.host}</span> atau{' '}
                  <span className="text-foreground">{DEVICE.lanIp}</span>
                </>
              ) : (
                'Tidak dipakai. Alat hanya bisa dibuka lewat WiFi alat.'
              )
            }
          >
            {net.mode === 'router' && <StatusDot level="normal" animate />}
            <button className={outline} onClick={() => sec.requirePin('mengganti WiFi lokasi', onReset)}>
              {net.mode === 'router' ? 'Ganti WiFi' : 'Sambungkan ke router'}
            </button>
          </Row>
          <Row
            title={
              <span className="flex items-center gap-2">
                <IconWifi className="h-4 w-4 text-primary" /> WiFi alat · {DEVICE.hotspot}
              </span>
            }
            desc={
              net.mode === 'ap' ? (
                <>
                  Jalan utama: sambung ke WiFi ini, buka <span className="text-foreground">{DEVICE.setupIp}</span>. Tidak
                  bisa dimatikan selama router tidak dipakai.
                </>
              ) : net.apOn ? (
                <>
                  Cadangan saat router mati: sambung ke WiFi ini, buka{' '}
                  <span className="text-foreground">{DEVICE.setupIp}</span>.
                </>
              ) : (
                'Mati. Jika router mati, tahan tombol SETUP 5 detik untuk menyalakannya lagi.'
              )
            }
          >
            <Toggle
              on={net.mode === 'ap' ? true : net.apOn}
              disabled={net.mode === 'ap'}
              onChange={(v) =>
                sec.requirePin(v ? 'menyalakan WiFi alat' : 'mematikan WiFi alat', () => onNetChange({ ...net, apOn: v }))
              }
            />
          </Row>
          <Row
            title="Password WiFi alat"
            desc={net.apPass === DEVICE.hotspotPass ? 'Masih sama dengan stiker. Disarankan diganti.' : 'Sudah diganti dari bawaan stiker.'}
          >
            <button className={outline} onClick={() => sec.requirePin('mengganti password WiFi alat', () => setModal('ap'))}>
              Ganti password
            </button>
          </Row>
        </div>
      </Card>

      <NotifySettings onSaved={flash} />

      <Card className="p-6">
        <Label>Daftar alat</Label>
        <div className="mt-2">
          {devices.map((f) => (
            <div key={f.id} className="flex items-center justify-between gap-3 border-b border-hairline py-4 last:border-0">
              <div className="flex items-center gap-3">
                <StatusDot level={f.online ? 'normal' : 'offline'} />
                <div>
                  <div className="text-sm font-medium">{f.name}</div>
                  <div className="text-[11px] text-muted-foreground">
                    unit-{f.index} · {f.online ? 'terhubung' : 'tidak terjangkau'}
                  </div>
                </div>
              </div>
              {confirming === f.id ? (
                <div className="flex items-center gap-2">
                  <button onClick={() => setConfirming(null)} className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted">
                    Batal
                  </button>
                  <button
                    onClick={() => {
                      setConfirming(null)
                      flash(`${f.name} dilupakan (demo).`)
                    }}
                    className="rounded-lg bg-alert px-3 py-1.5 text-sm text-primary-foreground hover:bg-alert/90"
                  >
                    Ya, lupakan
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => sec.requirePin(`melupakan ${f.name}`, () => setConfirming(f.id))}
                  className="flex items-center gap-1.5 text-sm text-alert hover:underline"
                >
                  {!sec.unlocked && <IconLock className="h-3.5 w-3.5" />} Lupakan alat ini
                </button>
              )}
            </div>
          ))}
        </div>
      </Card>

      <div className="flex items-start gap-3 rounded-2xl border border-border bg-surface/60 p-4 text-sm text-muted-foreground">
        <IconShield className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <p>
          Salah PIN 5 kali, kontrol dikunci sementara: 1 menit, lalu 2, 4, dan seterusnya. Menebak semua PIN akan
          memakan waktu berminggu-minggu.
        </p>
      </div>

      <button
        onClick={() => sec.requirePin('mengulang setup alat', onReset)}
        className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        {!sec.unlocked && <IconLock className="h-3.5 w-3.5" />} ↺ Setup ulang alat (demo)
      </button>

      <p className="text-xs text-muted-foreground">
        IoT Bina Desa · versi {BUILD_INFO.version}
        {BUILD_INFO.commit && ` (${BUILD_INFO.commit.slice(0, 7)})`}
      </p>

      {modal === 'pin' && (
        <ChangePinModal
          onClose={() => setModal(null)}
          onSave={async (p) => {
            try {
              await sec.setPin(p)
              setModal(null)
              flash('PIN baru tersimpan. Kontrol dikunci, gunakan PIN baru untuk membuka.')
            } catch (e) {
              setModal(null)
              flash(
                e instanceof ApiError && e.message
                  ? `PIN tidak tersimpan: ${e.message}`
                  : 'PIN tidak tersimpan: alat tidak menjawab. Coba lagi.',
              )
            }
          }}
        />
      )}
      {modal === 'ap' && (
        <ApPassModal
          onClose={() => setModal(null)}
          onSave={(p) => {
            onNetChange({ ...net, apPass: p })
            setModal(null)
            flash('Password WiFi alat diganti. HP yang tersambung lewat WiFi alat perlu masuk ulang.')
          }}
        />
      )}
    </div>
  )
}
