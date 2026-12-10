import { useEffect, useState, type ReactNode } from 'react'
import { IS_MOCK } from '../config'
import { Label, Portal, Spinner } from './ui'
import binaDesaLogo from '../assets/bina-desa-logo.webp'
import binaDesaLogoSmall from '../assets/bina-desa-logo-72.webp'
import QrCode from './onboarding/QrCode'
import SetupSticker from './onboarding/SetupSticker'
import PinInput, { weakPinReason } from './PinInput'
import BrandLockup from './PartnerLogos'
import { DeviceHoldIllo, PhoneWifiIllo } from './onboarding/Illustrations'
import { DEVICE, addressQr, apAddressQr, fmt, hotspotQr } from './onboarding/device'
import type { NetConfig } from '../security'
import {
  IconAlert,
  IconBack,
  IconCheck,
  IconEdit,
  IconEye,
  IconEyeOff,
  IconGlobe,
  IconLock,
  IconPhone,
  IconPower,
  IconQr,
  IconRefresh,
  IconRestart,
  IconRouter,
  IconWifi,
} from './onboarding/Icons'

/* ------------------------------------------------------------------------- */
/* Hybrid flow. Device WiFi (hotspot) stays on permanently; the site router   */
/* is optional.                                                               */
/*   Tahap A (served by the device hotspot): hotspot → pin → wifi →           */
/*            [connect] → access                                              */
/*   Tahap B (full UI): [find] → name → done                                   */
/* [ ] steps only exist when the router is used.                              */
/* ------------------------------------------------------------------------- */

type StepId = 'hotspot' | 'pin' | 'wifi' | 'connect' | 'access' | 'find' | 'name' | 'done'
type Mode = 'router' | 'ap'
type FailReason = 'password' | 'range' | 'band' | 'timeout'

const PHASE_A: StepId[] = ['hotspot', 'pin', 'wifi', 'connect', 'access']

// Only 2.4 GHz networks — the ESP32 radio cannot see 5 GHz at all.
const SCANNED = [
  { name: 'Kolam-Rumah', strength: 4, secure: true },
  { name: 'IndiHome-2.4G', strength: 3, secure: true },
  { name: 'Gudang-Belakang', strength: 2, secure: true },
  { name: 'WiFi-Balai-Desa', strength: 2, secure: false },
  { name: 'Warung-Bu-Sri', strength: 1, secure: true },
]

const CONNECT_TIMEOUT = 30
const FIND_TIMEOUT = 60
const POLL_EVERY = 3

/** Countdown tied to a reset key; derived so a new key never reads a stale 0. */
function useCountdown(total: number, running: boolean, resetKey: number) {
  const [s, setS] = useState({ key: resetKey, left: total })
  const left = s.key === resetKey ? s.left : total
  useEffect(() => {
    if (!running) return
    const id = setInterval(() => {
      setS((prev) => {
        const cur = prev.key === resetKey ? prev.left : total
        return { key: resetKey, left: Math.max(0, cur - 1) }
      })
    }, 1000)
    return () => clearInterval(id)
  }, [running, resetKey, total])
  return left
}

function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  return now
}

function Bars({ n, className = '' }: { n: number; className?: string }) {
  return (
    <span className={`inline-flex items-end gap-[3px] ${className}`} aria-label={`Sinyal ${n} dari 4`}>
      {[1, 2, 3, 4].map((b) => (
        <span
          key={b}
          className={`w-[5px] rounded-sm ${b <= n ? (n === 1 ? 'bg-warning' : 'bg-primary') : 'bg-border'}`}
          style={{ height: `${b * 4 + 2}px` }}
        />
      ))}
    </span>
  )
}


/* -------------------------- shared chrome -------------------------- */

function NavRow({ onBack, onRestart }: { onBack?: () => void; onRestart: () => void }) {
  const [confirm, setConfirm] = useState(false)
  return (
    <div className="flex min-h-11 items-center justify-between gap-2">
      {onBack ? (
        <button
          onClick={onBack}
          className="-ml-2 flex h-11 items-center gap-1 rounded-lg px-2 font-semibold text-foreground hover:bg-muted"
        >
          <IconBack /> Kembali
        </button>
      ) : (
        <span />
      )}
      {confirm ? (
        <div className="flex items-center gap-1 text-sm">
          <span className="text-muted-foreground">Ulangi semua?</span>
          <button onClick={() => setConfirm(false)} className="h-11 rounded-lg px-3 font-semibold hover:bg-muted">
            Batal
          </button>
          <button
            onClick={() => {
              setConfirm(false)
              onRestart()
            }}
            className="h-11 rounded-lg bg-alert/10 px-3 font-semibold text-alert"
          >
            Ya, ulangi
          </button>
        </div>
      ) : (
        <button
          onClick={() => setConfirm(true)}
          className="-mr-2 flex h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <IconRestart className="h-4 w-4" /> Ulangi dari awal
        </button>
      )}
    </div>
  )
}

/** Clearly-marked prototype controls; not part of the real device UI. */
function SimBar({ children }: { children: ReactNode }) {
  // Simulation controls only exist in mock builds (demo, staging, local dev).
  if (!IS_MOCK) return null
  return (
    <div className="rounded-xl border border-dashed border-muted-foreground/40 p-3">
      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        Simulasi prototipe · tidak ada di alat asli
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}
const simBtn = 'rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground hover:bg-muted'

/* ----------------------------- Tahap A ----------------------------- */

const aPrimary =
  'flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-primary-strong px-6 text-lg font-semibold text-white shadow-sm transition active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/40 sm:flex-1'
const aGhost =
  'flex h-14 w-full items-center justify-center gap-2 rounded-xl border-2 border-border bg-card px-6 text-base font-semibold text-foreground transition hover:bg-muted active:scale-[.99] sm:flex-1'
const aCard = 'rounded-2xl border border-border bg-card p-5'
const aInput =
  'h-14 w-full rounded-xl border-2 border-border bg-card px-4 text-lg text-foreground outline-none transition focus:border-primary-strong'
const actions = 'flex flex-col gap-3 sm:flex-row'

function AScreen({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div key={id} className="bfk-rise space-y-4">
      {children}
    </div>
  )
}

function ATitle({ icon, title }: { icon?: ReactNode; title: string }) {
  return (
    <div className="pt-1">
      {icon && <div className="mb-3">{icon}</div>}
      <h1 className="text-[26px] font-bold leading-tight text-foreground lg:text-3xl">{title}</h1>
    </div>
  )
}

function NumberedCard({ n, title, children }: { n: number; title: string; children?: ReactNode }) {
  return (
    <div className={aCard}>
      <div className="flex gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary-strong text-base font-bold text-white">
          {n}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold leading-snug text-foreground">{title}</h2>
          {children && <div className="mt-2 space-y-3 text-base leading-relaxed text-foreground/80">{children}</div>}
        </div>
      </div>
    </div>
  )
}

function TipList({ tips }: { tips: { icon: ReactNode; title: string; text: ReactNode }[] }) {
  return (
    <ul className="space-y-3">
      {tips.map((t) => (
        <li key={t.title} className="flex gap-3">
          <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-muted text-primary-strong">
            {t.icon}
          </span>
          <div className="text-base leading-snug">
            <div className="font-bold text-foreground">{t.title}</div>
            <div className="text-foreground/75">{t.text}</div>
          </div>
        </li>
      ))}
    </ul>
  )
}

function Credential({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
        {icon} {label}
      </dt>
      <dd className="break-all text-lg font-bold tracking-wide text-foreground">{value}</dd>
    </div>
  )
}

/* ----------------------------- Tahap B ----------------------------- */

const btn =
  'rounded-lg bg-primary px-6 py-3 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:opacity-40'
const ghost = 'rounded-lg border border-border px-6 py-3 text-sm font-medium text-foreground transition hover:bg-muted'

function StepFrame({
  id,
  eyebrow,
  title,
  children,
  art,
}: {
  id: string
  eyebrow: string
  title: string
  children: ReactNode
  art: ReactNode
}) {
  return (
    <div
      key={id}
      className="bfk-rise grid min-h-[520px] grid-cols-1 overflow-hidden rounded-2xl border border-border bg-card lg:grid-cols-[1.05fr_1fr]"
    >
      <div className="relative flex min-h-[260px] items-center justify-center overflow-hidden bg-primary p-10 text-primary-foreground">
        {art}
      </div>
      <div className="flex flex-col justify-center gap-6 p-7 sm:p-10 lg:p-14">
        <div>
          <Label>{eyebrow}</Label>
          <h2 className="mt-3 font-display text-3xl leading-tight text-foreground">{title}</h2>
        </div>
        {children}
      </div>
    </div>
  )
}

function Radar() {
  return (
    <div className="relative grid h-52 w-52 place-items-center">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="absolute inset-0 rounded-full border-2 border-primary-foreground/60"
          style={{ animation: `bfk-ring 2.4s ease-out ${i * 0.8}s infinite both` }}
        />
      ))}
      <div className="grid h-20 w-20 place-items-center rounded-2xl bg-white shadow-lg">
        <img src={binaDesaLogo} alt="" className="h-14 w-14 object-contain" />
      </div>
    </div>
  )
}

/** Phone-style "join WiFi" dialog: bottom sheet on phones, centred card on wider screens. */
function WifiPasswordSheet({
  name,
  strength,
  pass,
  onPass,
  show,
  onToggleShow,
  onCancel,
  onConnect,
}: {
  name: string
  strength: number
  pass: string
  onPass: (v: string) => void
  show: boolean
  onToggleShow: () => void
  onCancel: () => void
  onConnect: () => void
}) {
  const ok = pass.length >= 8
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  return (
    <Portal>
      <div
        className="fixed inset-0 z-[60] flex items-end justify-center bg-foreground/40 backdrop-blur-sm sm:items-center sm:p-4"
        onClick={onCancel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="wifi-sheet-title"
      >
        <form
          className="bfk-rise w-full max-w-md rounded-t-3xl border border-border bg-card p-6 pb-8 font-system text-foreground shadow-2xl sm:rounded-3xl sm:pb-6"
          onClick={(e) => e.stopPropagation()}
          onSubmit={(e) => {
            e.preventDefault()
            if (ok) onConnect()
          }}
        >
          <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-border sm:hidden" />
          <div className="flex items-center gap-3">
            <Bars n={strength} />
            <h2 id="wifi-sheet-title" className="min-w-0 truncate text-xl font-bold">
              {name}
            </h2>
          </div>

          <label htmlFor="wifi-sheet-pass" className="mt-5 block text-base font-bold">
            Password
          </label>
          <div className="relative mt-2">
            <input
              id="wifi-sheet-pass"
              type={show ? 'text' : 'password'}
              value={pass}
              onChange={(e) => onPass(e.target.value)}
              placeholder="Minimal 8 karakter"
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              autoFocus
              className={`${aInput} pr-28`}
            />
            <button
              type="button"
              onClick={onToggleShow}
              className="absolute right-1.5 top-1.5 flex h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-bold text-primary-strong hover:bg-muted"
            >
              {show ? <IconEyeOff className="h-4 w-4" /> : <IconEye className="h-4 w-4" />}
              {show ? 'Sembunyi' : 'Lihat'}
            </button>
          </div>
          {pass.length > 0 && !ok && <p className="mt-2 text-sm font-medium text-alert">Password WiFi minimal 8 karakter.</p>}

          {strength === 1 && (
            <div className="mt-4 flex gap-3 rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm text-foreground">
              <IconAlert className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
              Sinyal lemah. Alat bisa sering putus. Jika bisa, dekatkan alat ke router.
            </div>
          )}

          <div className="mt-6 grid grid-cols-2 gap-3">
            <button type="button" className={aGhost} onClick={onCancel}>
              Batal
            </button>
            <button type="submit" className={aPrimary} disabled={!ok}>
              Sambungkan
            </button>
          </div>
        </form>
      </div>
    </Portal>
  )
}

/* ============================= Onboarding ============================= */

export default function Onboarding({
  onDone,
}: {
  /** Called at the end of setup with the network choice and the new control PIN. */
  onDone: (cfg: NetConfig, setup: { pin: string; name: string }) => void
}) {
  const clock = useClock()
  const [step, setStep] = useState<StepId>('hotspot')
  const [mode, setMode] = useState<Mode>('router')
  /** Which network the phone is on for Tahap B. */
  const [via, setVia] = useState<'lan' | 'ap'>('lan')
  const [sticker, setSticker] = useState(false)
  const inA = PHASE_A.includes(step)

  // Setup window: changing settings without a PIN is only allowed shortly after the button press.
  const [setupKey, setSetupKey] = useState(0)
  const [setupExpired, setSetupExpired] = useState(false)
  const setupOpen = ['hotspot', 'pin', 'wifi', 'connect'].includes(step)
  const setupLeft = useCountdown(DEVICE.setupMinutes * 60, setupOpen && !setupExpired, setupKey)

  // PIN
  const [pin1, setPin1] = useState('')
  const [pin2, setPin2] = useState('')
  const weak = weakPinReason(pin1)
  const pinMismatch = pin2.length === 4 && pin2 !== pin1
  const pinOk = pin1.length === 4 && !weak && pin2 === pin1

  // WiFi
  const [scanKey, setScanKey] = useState(0)
  const [scanning, setScanning] = useState(true)
  const [ssid, setSsid] = useState<string | null>(null)
  const [manual, setManual] = useState(false)
  const [manualSsid, setManualSsid] = useState('')
  const [pass, setPass] = useState('')
  const [showPass, setShowPass] = useState(false)
  /** Password pop-up for the network tapped in the list, like joining WiFi on a phone. */
  const [passSheet, setPassSheet] = useState(false)

  // Connect
  const [connectKey, setConnectKey] = useState(0)
  const [connectFail, setConnectFail] = useState<FailReason | null>(null)
  const connectLeft = useCountdown(CONNECT_TIMEOUT, step === 'connect' && !connectFail, connectKey)

  // Find
  const [findKey, setFindKey] = useState(0)
  const [notFound, setNotFound] = useState(false)
  const findLeft = useCountdown(FIND_TIMEOUT, step === 'find' && !notFound, findKey)

  // Name
  const [name, setName] = useState('Kolam Bioflok A')
  const [assign, setAssign] = useState('Bioflok')

  const targetSsid = manual ? manualSsid.trim() : ssid
  const selected = SCANNED.find((s) => s.name === ssid)
  const needsPass = manual ? false : (selected?.secure ?? true)
  const passOk = manual ? pass.length === 0 || pass.length >= 8 : !needsPass || pass.length >= 8
  const canConnect = !!targetSsid && passOk
  // Device WiFi password can be changed later in Pengaturan.
  const effectiveApPass = DEVICE.hotspotPass

  useEffect(() => {
    if (setupOpen && setupLeft === 0) setSetupExpired(true)
  }, [setupLeft, setupOpen])

  useEffect(() => {
    if (step !== 'wifi' || mode !== 'router') return
    setScanning(true)
    const t = setTimeout(() => setScanning(false), 1600)
    return () => clearTimeout(t)
  }, [step, scanKey, mode])

  useEffect(() => {
    if (step === 'connect' && !connectFail && connectLeft === 0) setConnectFail('timeout')
  }, [connectLeft, step, connectFail])

  useEffect(() => {
    if (step === 'find' && !notFound && findLeft === 0) setNotFound(true)
  }, [findLeft, step, notFound])

  const startConnect = () => {
    setConnectFail(null)
    setConnectKey((k) => k + 1)
    setStep('connect')
  }
  const startFind = () => {
    setVia('lan')
    setNotFound(false)
    setFindKey((k) => k + 1)
    setStep('find')
  }
  const restart = () => {
    setStep('hotspot')
    setMode('router')
    setVia('lan')
    setSetupExpired(false)
    setSetupKey((k) => k + 1)
    setPin1('')
    setPin2('')
    setSsid(null)
    setManual(false)
    setManualSsid('')
    setPass('')
    setShowPass(false)
    setPassSheet(false)
    setConnectFail(null)
    setConnectKey((k) => k + 1)
    setNotFound(false)
    setFindKey((k) => k + 1)
    setName('Kolam Bioflok A')
    setAssign('Bioflok')
  }
  const finish = () =>
    onDone(
      {
        mode,
        ssid: mode === 'router' ? targetSsid : null,
        apPass: effectiveApPass,
        apOn: true,
      },
      { pin: pin1, name },
    )

  const back: Partial<Record<StepId, () => void>> = {
    pin: () => setStep('hotspot'),
    wifi: () => setStep('pin'),
    connect: () => setStep('wifi'),
    access: mode === 'ap' ? () => setStep('wifi') : undefined,
    find: () => setStep('access'),
    name: via === 'lan' && mode === 'router' ? () => setStep('find') : () => setStep('access'),
  }

  /* ============================ TAHAP A ============================ */
  if (inA) {
    const elapsed = CONNECT_TIMEOUT - connectLeft
    const phase = elapsed < 2 ? 0 : elapsed < 5 ? 1 : 2

    return (
      <div className="min-h-screen bg-background font-system text-foreground">
        <div className="mx-auto max-w-md px-4 pb-10 pt-4 sm:max-w-2xl lg:max-w-6xl lg:px-8">
          {/* Light header — no sidebar nav in Tahap A */}
          <header className="flex flex-col items-center gap-3 border-b border-border pb-3 sm:flex-row sm:justify-between">
            <BrandLockup binaDesaSrc={binaDesaLogoSmall} />
            {setupOpen && !setupExpired && (
              <div
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${
                  setupLeft < 120 ? 'bg-warning/15 text-warning' : 'bg-accent/15 text-primary-strong'
                }`}
                title="Mode setup mati sendiri demi keamanan"
              >
                <span className="h-2 w-2 rounded-full bg-current" style={{ animation: 'bfk-blink 0.8s steps(1) infinite' }} />
                Mode setup {fmt(setupLeft)}
              </div>
            )}
          </header>

          <div className="lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-12 lg:pt-8">
            {/* Desktop aside */}
            <aside className="hidden lg:block">
              <div className="sticky top-6 space-y-6">
                <div className="space-y-3 rounded-2xl border border-border bg-card p-4 text-sm">
                  <div className="font-bold text-foreground">WiFi alat</div>
                  <dl className="space-y-2">
                    <Credential icon={<IconWifi className="h-3.5 w-3.5" />} label="Nama" value={DEVICE.hotspot} />
                    <Credential icon={<IconGlobe className="h-3.5 w-3.5" />} label="Alamat" value={DEVICE.setupIp} />
                  </dl>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Lupa PIN nanti? Tahan tombol SETUP 10 detik di alat.
                  </p>
                </div>
              </div>
            </aside>

            <main className="min-w-0 lg:max-w-3xl">
              <div className="space-y-3 py-4 lg:pt-0">
                <NavRow onBack={setupExpired ? undefined : back[step]} onRestart={restart} />
              </div>

              {setupExpired ? (
                <AScreen id="expired">
                  <ATitle
                    icon={
                      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-warning/15 text-warning">
                        <IconPower className="h-7 w-7" />
                      </span>
                    }
                    title="Mode setup sudah berakhir"
                  />
                  <div className="grid gap-4 lg:grid-cols-2">
                    <NumberedCard n={1} title="Tahan tombol SETUP 5 detik">
                      <p>Tunggu sampai LED berkedip biru lagi.</p>
                      <div className="flex justify-center">
                        <DeviceHoldIllo />
                      </div>
                    </NumberedCard>
                    <NumberedCard n={2} title="Muat ulang halaman ini">
                      <p>HP tetap tersambung ke WiFi alat, jadi tidak perlu pindah WiFi.</p>
                    </NumberedCard>
                  </div>
                  <div className={actions}>
                    <button
                      className={aPrimary}
                      onClick={() => {
                        setSetupExpired(false)
                        setSetupKey((k) => k + 1)
                        setStep('hotspot')
                      }}
                    >
                      Sudah, mulai lagi
                    </button>
                  </div>
                </AScreen>
              ) : (
                <>
                  {/* ------------------------- 1 · hotspot ------------------------- */}
                  {step === 'hotspot' && (
                    <AScreen id="hotspot">
                      <ATitle title="Sambungkan HP ke WiFi alat" />

                      <div className="grid gap-4 lg:grid-cols-2">
                        <NumberedCard n={1} title="Nyalakan mode setup">
                          <p>
                            Alat baru masuk mode setup sendiri. Untuk setup ulang,{' '}
                            <b className="text-foreground">tahan tombol SETUP 5 detik</b> sampai{' '}
                            <b className="text-foreground">LED berkedip biru</b>.
                          </p>
                          <div className="flex justify-center rounded-xl bg-muted/60 py-2">
                            <DeviceHoldIllo />
                          </div>
                        </NumberedCard>

                        <NumberedCard n={2} title="Sambungkan WiFi HP ke alat">
                          <p>
                            Buka <b className="text-foreground">Pengaturan → WiFi</b> di HP, pilih nama ini, lalu ketik
                            password-nya.
                          </p>
                          <div className="flex items-center gap-4">
                            <PhoneWifiIllo />
                            <dl className="min-w-0 flex-1 space-y-3">
                              <Credential icon={<IconWifi className="h-3.5 w-3.5" />} label="Nama WiFi" value={DEVICE.hotspot} />
                              <Credential icon={<IconLock className="h-3.5 w-3.5" />} label="Password" value={DEVICE.hotspotPass} />
                            </dl>
                          </div>
                          <div className="flex items-center gap-4 rounded-xl bg-muted/60 p-3">
                            <QrCode value={hotspotQr} size={104} label={`QR WiFi ${DEVICE.hotspot}`} />
                            <p className="text-sm leading-snug">
                              <b className="flex items-center gap-1.5 text-foreground">
                                <IconQr className="h-4 w-4" /> Lebih cepat: scan QR
                              </b>
                              Arahkan kamera HP ke QR di stiker box. HP akan menawarkan untuk bergabung.
                            </p>
                          </div>
                        </NumberedCard>

                        <NumberedCard n={3} title='Pilih "Tetap tersambung"'>
                          <p>
                            HP mungkin bilang <i>"WiFi ini tidak ada internet"</i>. Itu normal. Pilih{' '}
                            <b className="text-foreground">Tetap tersambung</b> agar HP tidak pindah ke data seluler.
                          </p>
                        </NumberedCard>

                        <NumberedCard n={4} title="Halaman setup terbuka sendiri">
                          <p>
                            Jika tidak terbuka, buka browser dan ketik <b className="text-foreground">{DEVICE.setupIp}</b>
                          </p>
                        </NumberedCard>
                      </div>

                      <div className={actions}>
                        <button className={aPrimary} onClick={() => setStep('pin')}>
                          Saya sudah tersambung
                        </button>
                        <button className={aGhost} onClick={() => setSticker(true)}>
                          <IconQr /> Lihat stiker panduan
                        </button>
                      </div>
                      <p className="text-center text-sm text-muted-foreground sm:text-left">
                        Panduan ini juga tercetak di stiker pada box kontrol.
                      </p>
                      <SimBar>
                        <button className={simBtn} onClick={() => setSetupExpired(true)}>
                          Mode setup habis
                        </button>
                      </SimBar>
                    </AScreen>
                  )}

                  {/* --------------------------- 2 · pin --------------------------- */}
                  {step === 'pin' && (
                    <AScreen id="pin">
                      <ATitle title="Buat PIN baru" />

                      <div className={`${aCard} grid gap-6 sm:grid-cols-2`}>
                        <div className="space-y-3 text-center">
                          <label htmlFor="pin-1" className="block text-base font-bold text-foreground">
                            PIN baru (4 angka)
                          </label>
                          <PinInput id="pin-1" label="PIN baru" value={pin1} onChange={setPin1} error={!!weak} size="lg" autoFocus />
                          <p className={`min-h-5 text-sm ${weak ? 'text-alert' : 'text-muted-foreground'}`}>
                            {weak ?? ''}
                          </p>
                        </div>
                        <div className={`space-y-3 text-center transition ${pin1.length === 4 && !weak ? '' : 'pointer-events-none opacity-40'}`}>
                          <label htmlFor="pin-2" className="block text-base font-bold text-foreground">
                            Ulangi PIN
                          </label>
                          <PinInput id="pin-2" label="Ulangi PIN" value={pin2} onChange={setPin2} error={pinMismatch} size="lg" />
                          <p className={`min-h-5 text-sm ${pinMismatch ? 'text-alert' : 'text-normal'}`}>
                            {pinMismatch ? 'PIN tidak sama.' : pin2.length === 4 ? 'PIN cocok.' : ''}
                          </p>
                        </div>
                      </div>

                      <div className={actions}>
                        <button
                          className={aPrimary}
                          disabled={!pinOk}
                          // The PIN is sent to the device with the rest of the setup
                          // (POST /api/setup/complete) when onboarding finishes.
                          onClick={() => setStep('wifi')}
                        >
                          Simpan PIN
                        </button>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Lupa PIN nanti? Tahan tombol SETUP 10 detik di alat untuk membuat PIN baru.
                      </p>
                    </AScreen>
                  )}

                  {/* --------------------------- 3 · wifi -------------------------- */}
                  {step === 'wifi' && (
                    <AScreen id="wifi">
                      <ATitle title="Bagaimana alat dibuka sehari-hari?" />

                      <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Cara tersambung">
                        {(
                          [
                            {
                              m: 'router' as Mode,
                              icon: <IconRouter className="h-6 w-6" />,
                              title: 'Lewat WiFi lokasi',
                            },
                            {
                              m: 'ap' as Mode,
                              icon: <IconWifi className="h-6 w-6" />,
                              title: 'Pakai WiFi alat saja',
                            },
                          ]
                        ).map((o) => {
                          const on = mode === o.m
                          return (
                            <button
                              key={o.m}
                              role="radio"
                              aria-checked={on}
                              onClick={() => setMode(o.m)}
                              className={`flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition ${
                                on ? 'border-primary-strong bg-primary/8' : 'border-border bg-card hover:bg-muted'
                              }`}
                            >
                              <span
                                className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${
                                  on ? 'bg-primary-strong text-white' : 'bg-muted text-primary-strong'
                                }`}
                              >
                                {o.icon}
                              </span>
                              <span className="min-w-0">
                                <span className="block text-lg font-bold text-foreground">{o.title}</span>
                              </span>
                            </button>
                          )
                        })}
                      </div>

                      {mode === 'ap' ? (
                        <>
                          <div className={aCard}>
                            <h2 className="mb-3 text-base font-bold text-foreground">Yang perlu diketahui</h2>
                            <TipList
                              tips={[
                                {
                                  icon: <IconPhone className="h-5 w-5" />,
                                  title: 'Pindah WiFi setiap membuka alat',
                                  text: `Sambung ke ${DEVICE.hotspot}. Selama itu internet HP terputus.`,
                                },
                                {
                                  icon: <IconWifi className="h-5 w-5" />,
                                  title: 'Jangkauan ±10–30 meter',
                                  text: 'Buka alat dari dekat box kontrol.',
                                },
                                {
                                  icon: <IconRefresh className="h-5 w-5" />,
                                  title: 'Jam alat diambil dari HP Anda',
                                  text: (
                                    <>
                                      Penting untuk jadwal pakan. Sekarang:{' '}
                                      <b className="tabular-nums text-foreground">
                                        {clock.toLocaleString('id-ID', {
                                          weekday: 'short',
                                          day: 'numeric',
                                          month: 'short',
                                          hour: '2-digit',
                                          minute: '2-digit',
                                        })}
                                      </b>
                                    </>
                                  ),
                                },
                              ]}
                            />
                          </div>
                          <div className={actions}>
                            <button className={aPrimary} onClick={() => setStep('access')}>
                              Lanjut tanpa router
                            </button>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className={`${aCard} p-0`}>
                            <div className="flex items-center justify-between border-b border-border px-4 py-3">
                              <span className="text-sm font-bold text-foreground">
                                {scanning ? 'Alat sedang memindai…' : `${SCANNED.length} WiFi ditemukan`}
                              </span>
                              <button
                                onClick={() => setScanKey((k) => k + 1)}
                                disabled={scanning}
                                className="flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-bold text-primary-strong hover:bg-muted disabled:opacity-50"
                              >
                                <IconRefresh className={`h-4 w-4 ${scanning ? 'animate-spin' : ''}`} /> Segarkan
                              </button>
                            </div>

                            {scanning ? (
                              <div className="flex flex-col items-center gap-3 px-4 py-10 text-foreground/70">
                                <Spinner size={44} />
                                <span className="text-base">Mencari WiFi di sekitar alat…</span>
                              </div>
                            ) : (
                              <ul className="divide-y divide-border">
                                {SCANNED.map((s) => {
                                  const on = !manual && ssid === s.name
                                  return (
                                    <li key={s.name}>
                                      <button
                                        onClick={() => {
                                          setManual(false)
                                          setSsid(s.name)
                                          setPass('')
                                          setShowPass(false)
                                          // Open network: connect right away. Secured: ask the password first.
                                          if (s.secure) setPassSheet(true)
                                          else startConnect()
                                        }}
                                        className={`flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition ${
                                          on ? 'bg-primary/10' : 'hover:bg-muted'
                                        }`}
                                      >
                                        <Bars n={s.strength} />
                                        <span className="min-w-0 flex-1">
                                          <span className="block truncate text-lg font-semibold text-foreground">{s.name}</span>
                                        </span>
                                        <span
                                          className={`grid h-7 w-7 place-items-center rounded-full border-2 ${
                                            on ? 'border-primary-strong bg-primary-strong text-white' : 'border-border'
                                          }`}
                                        >
                                          {on && <IconCheck className="h-4 w-4" />}
                                        </span>
                                      </button>
                                    </li>
                                  )
                                })}
                              </ul>
                            )}
                          </div>

                          {!scanning && (
                            <button
                              onClick={() => {
                                setManual((m) => !m)
                                setSsid(null)
                                setPass('')
                              }}
                              className="flex w-full items-center gap-2 rounded-xl px-1 py-2 text-left text-base font-semibold text-primary-strong"
                            >
                              <IconEdit className="h-4 w-4" />
                              {manual ? 'Kembali ke daftar WiFi' : 'Nama WiFi tidak ada? Isi manual'}
                            </button>
                          )}

                          {manual && (
                            <div className={`${aCard} space-y-2`}>
                              <label htmlFor="manual-ssid" className="text-base font-bold text-foreground">
                                Nama WiFi
                              </label>
                              <input
                                id="manual-ssid"
                                value={manualSsid}
                                onChange={(e) => setManualSsid(e.target.value)}
                                placeholder="Tulis persis, huruf besar/kecil"
                                autoCapitalize="none"
                                autoCorrect="off"
                                className={aInput}
                              />
                              <p className="text-sm text-muted-foreground">Untuk WiFi yang namanya disembunyikan.</p>
                            </div>
                          )}

                          {manual && (
                            <div className={`${aCard} space-y-2`}>
                              <label htmlFor="wifi-pass" className="text-base font-bold text-foreground">
                                Password WiFi
                              </label>
                              <div className="relative">
                                <input
                                  id="wifi-pass"
                                  type={showPass ? 'text' : 'password'}
                                  value={pass}
                                  onChange={(e) => setPass(e.target.value)}
                                  placeholder="Kosongkan jika tanpa password"
                                  autoCapitalize="none"
                                  autoCorrect="off"
                                  className={`${aInput} pr-28`}
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowPass((v) => !v)}
                                  className="absolute right-1.5 top-1.5 flex h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-bold text-primary-strong hover:bg-muted"
                                >
                                  {showPass ? <IconEyeOff className="h-4 w-4" /> : <IconEye className="h-4 w-4" />}
                                  {showPass ? 'Sembunyi' : 'Lihat'}
                                </button>
                              </div>
                              {pass.length > 0 && pass.length < 8 && (
                                <p className="text-sm font-medium text-alert">Password WiFi minimal 8 karakter.</p>
                              )}
                            </div>
                          )}

                          <div className="flex gap-3 rounded-xl bg-muted/70 p-4 text-sm leading-snug text-foreground/80">
                            <IconWifi className="mt-0.5 h-5 w-5 shrink-0 text-primary-strong" />
                            <span>
                              Alat hanya bisa memakai <b className="text-foreground">WiFi 2,4 GHz</b>. WiFi 5 GHz tidak
                              muncul di daftar. WiFi alat tetap menyala sebagai cadangan.
                            </span>
                          </div>

                          {manual && (
                            <div className={actions}>
                              <button className={aPrimary} disabled={!canConnect || scanning} onClick={startConnect}>
                                Sambungkan
                              </button>
                            </div>
                          )}

                          {passSheet && selected && !manual && (
                            <WifiPasswordSheet
                              name={selected.name}
                              strength={selected.strength}
                              pass={pass}
                              onPass={setPass}
                              show={showPass}
                              onToggleShow={() => setShowPass((v) => !v)}
                              onCancel={() => {
                                setPassSheet(false)
                                setSsid(null)
                                setPass('')
                              }}
                              onConnect={() => {
                                setPassSheet(false)
                                startConnect()
                              }}
                            />
                          )}
                        </>
                      )}
                    </AScreen>
                  )}

                  {/* ------------------------- 4 · connect ------------------------- */}
                  {step === 'connect' && !connectFail && (
                    <AScreen id="connect">
                      <div className="flex flex-col items-center pt-4 text-center">
                        <Spinner size={72} />
                        <h1 className="mt-5 text-[26px] font-bold leading-tight">Menghubungkan…</h1>
                      </div>

                      <div className="grid gap-4 lg:grid-cols-2">
                        <ol className={`${aCard} space-y-4`}>
                          {['Menyimpan pengaturan WiFi', `Menyambung ke ${targetSsid}`, 'Meminta alamat dari router'].map(
                            (label, i) => (
                              <li key={label} className="flex items-center gap-3 text-base">
                                <span
                                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${
                                    i < phase
                                      ? 'bg-normal text-white'
                                      : i === phase
                                        ? 'bg-primary/15 text-primary-strong'
                                        : 'bg-muted text-muted-foreground'
                                  }`}
                                >
                                  {i < phase ? <IconCheck className="h-4 w-4" /> : i === phase ? <Spinner size={18} /> : i + 1}
                                </span>
                                <span className={i <= phase ? 'font-semibold text-foreground' : 'text-muted-foreground'}>
                                  {label}
                                </span>
                              </li>
                            ),
                          )}
                        </ol>

                        <div className={`${aCard} self-start`}>
                          <div className="flex items-baseline justify-between text-sm">
                            <span className="font-bold text-foreground">Batas waktu</span>
                            <span className="font-bold tabular-nums text-foreground">{fmt(connectLeft)}</span>
                          </div>
                          <div className="mt-2 h-2 overflow-hidden rounded-full bg-border">
                            <div
                              className="h-full origin-left rounded-full bg-primary"
                              style={{ transform: `scaleX(${connectLeft / CONNECT_TIMEOUT})`, transition: 'transform 1s linear' }}
                            />
                          </div>
                        </div>
                      </div>

                      <SimBar>
                        <button className={simBtn} onClick={() => setStep('access')}>
                          Berhasil
                        </button>
                        <button className={simBtn} onClick={() => setConnectFail('password')}>
                          Password salah
                        </button>
                        <button className={simBtn} onClick={() => setConnectFail('range')}>
                          Router jauh
                        </button>
                        <button className={simBtn} onClick={() => setConnectFail('band')}>
                          Hanya 5 GHz
                        </button>
                        <button className={simBtn} onClick={() => setConnectFail('timeout')}>
                          Waktu habis
                        </button>
                      </SimBar>
                    </AScreen>
                  )}

                  {/* ----------------- Error 1: gagal tersambung WiFi ----------------- */}
                  {step === 'connect' && connectFail && (
                    <AScreen id="connect-fail">
                      <ATitle
                        icon={
                          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-alert/12 text-alert">
                            <IconAlert className="h-7 w-7" />
                          </span>
                        }
                        title={
                          {
                            password: 'Password WiFi salah',
                            range: 'Router terlalu jauh',
                            band: 'WiFi ini hanya 5 GHz',
                            timeout: 'Waktu habis',
                          }[connectFail]
                        }
                      />

                      <div className={aCard}>
                        <h2 className="mb-3 text-base font-bold text-foreground">Coba ini:</h2>
                        <TipList
                          tips={
                            {
                              password: [
                                {
                                  icon: <IconEye className="h-5 w-5" />,
                                  title: 'Lihat password yang diketik',
                                  text: 'Tekan "Lihat" di kolom password. Huruf besar dan kecil berbeda.',
                                },
                                {
                                  icon: <IconLock className="h-5 w-5" />,
                                  title: 'Tanya pemilik router',
                                  text: 'Password kadang sudah diganti. Biasanya tertulis di bawah router.',
                                },
                              ],
                              range: [
                                {
                                  icon: <IconWifi className="h-5 w-5" />,
                                  title: 'Dekatkan alat dan router',
                                  text: 'Jarak ideal kurang dari ±20 meter tanpa tembok tebal.',
                                },
                                {
                                  icon: <IconRefresh className="h-5 w-5" />,
                                  title: 'Pasang penguat sinyal',
                                  text: 'Repeater WiFi membantu jika jarak tidak bisa diubah.',
                                },
                              ],
                              band: [
                                {
                                  icon: <IconWifi className="h-5 w-5" />,
                                  title: 'Pilih WiFi 2,4 GHz',
                                  text: 'Biasanya namanya berakhiran "2.4G" atau tanpa "5G".',
                                },
                                {
                                  icon: <IconGlobe className="h-5 w-5" />,
                                  title: 'Nyalakan 2,4 GHz di router',
                                  text: 'Minta bantuan pemilik router untuk mengaktifkannya.',
                                },
                              ],
                              timeout: [
                                {
                                  icon: <IconPower className="h-5 w-5" />,
                                  title: 'Cek router menyala',
                                  text: 'Lampu router harus normal dan WiFi-nya bisa dipakai HP lain.',
                                },
                                {
                                  icon: <IconLock className="h-5 w-5" />,
                                  title: 'Periksa password',
                                  text: 'Lalu tekan "Coba lagi".',
                                },
                              ],
                            }[connectFail]
                          }
                        />
                      </div>

                      <p className="text-sm text-muted-foreground">
                        HP Anda masih tersambung ke WiFi alat, jadi bisa langsung mencoba lagi. Atau pilih{' '}
                        <b className="text-foreground">Pakai WiFi alat saja</b> dulu dan sambungkan router nanti.
                      </p>

                      <div className={actions}>
                        {connectFail === 'password' ? (
                          <>
                            <button
                              className={aPrimary}
                              onClick={() => {
                                setStep('wifi')
                                if (!manual) setPassSheet(true)
                              }}
                            >
                              Ubah password
                            </button>
                            <button className={aGhost} onClick={startConnect}>
                              Coba lagi
                            </button>
                          </>
                        ) : connectFail === 'band' ? (
                          <button className={aPrimary} onClick={() => setStep('wifi')}>
                            Pilih WiFi lain
                          </button>
                        ) : (
                          <>
                            <button className={aPrimary} onClick={startConnect}>
                              Coba lagi
                            </button>
                            <button className={aGhost} onClick={() => setStep('wifi')}>
                              Pilih WiFi lain
                            </button>
                          </>
                        )}
                      </div>
                    </AScreen>
                  )}

                  {/* -------------------------- 5 · access ------------------------- */}
                  {step === 'access' && (
                    <AScreen id="access">
                      <ATitle
                        icon={
                          <span className="relative grid h-14 w-14 place-items-center rounded-full bg-normal text-white">
                            <span
                              className="absolute inset-0 rounded-full border-2 border-normal"
                              style={{ animation: 'bfk-ring 1.6s ease-out 2 both' }}
                            />
                            <IconCheck className="h-7 w-7" />
                          </span>
                        }
                        title={mode === 'router' ? 'Alat sudah tersambung!' : 'WiFi alat siap dipakai'}
                      />

                      <div className={`grid gap-4 ${mode === 'router' ? 'lg:grid-cols-2' : ''}`}>
                        {mode === 'router' && (
                          <div className={`${aCard} border-2 border-primary-strong/30`}>
                            <div className="mb-3 flex items-center gap-2">
                              <span className="rounded-full bg-primary-strong px-2.5 py-0.5 text-xs font-bold text-white">
                                Sehari-hari
                              </span>
                              <span className="text-base font-bold text-foreground">Lewat WiFi lokasi</span>
                            </div>
                            <ol className="space-y-3 text-base text-foreground/80">
                              <li>
                                1. Sambungkan HP ke <b className="text-foreground">{targetSsid}</b>
                              </li>
                              <li className="space-y-2">
                                <span>2. Buka di browser:</span>
                                <div className="flex items-center gap-3 rounded-xl bg-primary/5 p-3">
                                  <QrCode value={addressQr} size={84} label={`QR alamat ${DEVICE.host}`} />
                                  <span className="break-all text-2xl font-bold text-primary-strong">{DEVICE.host}</span>
                                </div>
                              </li>
                              <li>
                                3. Tidak bisa dibuka? Ketik{' '}
                                <b className="rounded bg-muted px-1.5 py-0.5 text-foreground">{DEVICE.lanIp}</b>
                                <span className="block text-sm text-muted-foreground">
                                  HP Android lama kadang tidak bisa membuka .local
                                </span>
                              </li>
                            </ol>
                          </div>
                        )}

                        <div className={aCard}>
                          <div className="mb-3 flex items-center gap-2">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                mode === 'router' ? 'bg-muted text-foreground' : 'bg-primary-strong text-white'
                              }`}
                            >
                              {mode === 'router' ? 'Cadangan' : 'Sehari-hari'}
                            </span>
                            <span className="text-base font-bold text-foreground">
                              {mode === 'router' ? 'Jika router mati' : 'Lewat WiFi alat'}
                            </span>
                          </div>
                          <ol className="space-y-3 text-base text-foreground/80">
                            <li>
                              1. Sambungkan HP ke <b className="text-foreground">{DEVICE.hotspot}</b>
                              <span className="block text-sm text-muted-foreground">
                                Password: <b className="text-foreground">{effectiveApPass}</b>
                              </span>
                            </li>
                            <li className="space-y-2">
                              <span>2. Buka di browser:</span>
                              <div className="flex items-center gap-3 rounded-xl bg-muted/70 p-3">
                                <QrCode value={apAddressQr} size={84} label={`QR alamat ${DEVICE.setupIp}`} />
                                <span className="text-2xl font-bold text-foreground">{DEVICE.setupIp}</span>
                              </div>
                            </li>
                            <li>3. Pilih "Tetap tersambung" jika HP bilang tidak ada internet.</li>
                          </ol>
                        </div>
                      </div>

                      <div className={actions}>
                        {mode === 'router' ? (
                          <>
                            <button className={aPrimary} onClick={startFind}>
                              Sudah pindah ke {targetSsid}
                            </button>
                            <button
                              className={aGhost}
                              onClick={() => {
                                setVia('ap')
                                setStep('name')
                              }}
                            >
                              Lanjut dari WiFi alat
                            </button>
                          </>
                        ) : (
                          <button
                            className={aPrimary}
                            onClick={() => {
                              setVia('ap')
                              setStep('name')
                            }}
                          >
                            Lanjut
                          </button>
                        )}
                      </div>
                    </AScreen>
                  )}
                </>
              )}
            </main>
          </div>
        </div>
        {sticker && <SetupSticker onClose={() => setSticker(false)} />}
      </div>
    )
  }

  /* ============================ TAHAP B ============================ */
  const attempts = 1 + Math.floor((FIND_TIMEOUT - findLeft) / POLL_EVERY)

  return (
    <div className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-5">
        <BrandLockup binaDesaSrc={binaDesaLogo} variant="display" />
      </div>

      <div className="mb-5 space-y-3">
        <NavRow onBack={back[step]} onRestart={restart} />
      </div>

      {/* ---------------------------- find ---------------------------- */}
      {step === 'find' && !notFound && (
        <StepFrame id="find" eyebrow="Jaringan lokal" title="Menunggu alat muncul di jaringan…" art={<Radar />}>
          <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 text-foreground">
                <Spinner size={16} /> Percobaan ke-{attempts}
              </span>
              <span className="tabular-nums text-muted-foreground">batas {fmt(findLeft)}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-border">
              <div
                className="h-full origin-left rounded-full bg-primary"
                style={{ transform: `scaleX(${1 - findLeft / FIND_TIMEOUT})`, transition: 'transform 1s linear' }}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button className={ghost} onClick={() => setStep('access')}>
              Lihat instruksi lagi
            </button>
          </div>
          <SimBar>
            <button className={simBtn} onClick={() => setStep('name')}>
              Alat ditemukan
            </button>
            <button className={simBtn} onClick={() => setNotFound(true)}>
              Tidak ditemukan
            </button>
          </SimBar>
        </StepFrame>
      )}

      {/* ----------------- Error 2: alat tidak ditemukan ----------------- */}
      {step === 'find' && notFound && (
        <StepFrame
          id="find-fail"
         
          eyebrow="Belum ditemukan"
          title="Alat belum muncul di jaringan"
          art={
            <div className="grid h-40 w-40 place-items-center rounded-full border-2 border-primary-foreground/40">
              <IconAlert className="h-16 w-16" />
            </div>
          }
        >
          <TipList
            tips={[
              {
                icon: <IconPower className="h-5 w-5" />,
                title: 'Lihat LED alat',
                text: 'Hijau menyala tetap = sudah di jaringan. Biru berkedip = gagal ke router, ulangi dari awal.',
              },
              {
                icon: <IconPhone className="h-5 w-5" />,
                title: `HP harus di WiFi ${targetSsid}`,
                text: 'Bukan data seluler dan bukan WiFi lain.',
              },
              {
                icon: <IconGlobe className="h-5 w-5" />,
                title: `Coba alamat cadangan ${DEVICE.lanIp}`,
                text: 'Android lama kadang tidak bisa membuka .local. Jika berubah, lihat daftar perangkat di router.',
              },
              {
                icon: <IconWifi className="h-5 w-5" />,
                title: `Masih buntu? Pakai WiFi alat`,
                text: `Sambung ke ${DEVICE.hotspot}, buka ${DEVICE.setupIp}. Selalu bisa, dengan atau tanpa router.`,
              },
            ]}
          />
          <div className="flex flex-wrap gap-3">
            <button className={btn} onClick={startFind}>
              Coba lagi
            </button>
            <button className={ghost} onClick={() => setStep('name')}>
              Buka {DEVICE.lanIp}
            </button>
            <button
              className={ghost}
              onClick={() => {
                setVia('ap')
                setStep('name')
              }}
            >
              Lewat WiFi alat
            </button>
          </div>
        </StepFrame>
      )}

      {/* ---------------------------- name ---------------------------- */}
      {step === 'name' && (
        <StepFrame
          id="name"
         
          eyebrow="Identitas alat"
          title="Beri nama & tetapkan fitur"
          art={<div className="text-center font-display text-5xl leading-tight">{name || '—'}</div>}
        >
          <div className="space-y-2">
            <Label>Nama alat</Label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-border bg-surface px-4 py-3 text-base outline-none focus:border-accent"
            />
          </div>
          <div className="space-y-2">
            <Label>Tetapkan ke fitur</Label>
            <div className="grid grid-cols-2 gap-2">
              {['Bioflok', 'Air & pH', 'Hidroponik', 'Panel Surya'].map((a) => (
                <button
                  key={a}
                  onClick={() => setAssign(a)}
                  className={`rounded-lg border px-4 py-3 text-left text-sm transition ${
                    assign === a ? 'border-primary bg-primary/8 text-foreground' : 'border-border hover:bg-muted'
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-3">
            <button className={btn} disabled={!name.trim()} onClick={() => setStep('done')}>
              Simpan
            </button>
          </div>
        </StepFrame>
      )}

      {/* ---------------------------- done ---------------------------- */}
      {step === 'done' && (
        <StepFrame
          id="done"
         
          eyebrow="Selesai"
          title="Alat siap dipakai"
          art={
            <div className="relative grid h-40 w-40 place-items-center rounded-full border-2 border-primary-foreground/40">
              <span
                className="absolute inset-0 rounded-full border-2 border-primary-foreground/60"
                style={{ animation: 'bfk-ring 2s ease-out 3 both' }}
              />
              <IconCheck className="h-16 w-16" />
            </div>
          }
        >
          <div className="space-y-2 rounded-xl border border-border bg-surface p-4 text-sm text-muted-foreground">
            {mode === 'router' ? (
              <>
                <p>
                  <span className="font-medium text-foreground">Sehari-hari:</span> dari WiFi {targetSsid}, buka{' '}
                  <span className="text-foreground">{DEVICE.host}</span> (cadangan {DEVICE.lanIp}).
                </p>
                <p>
                  <span className="font-medium text-foreground">Router mati:</span> sambung ke {DEVICE.hotspot}, buka{' '}
                  {DEVICE.setupIp}.
                </p>
              </>
            ) : (
              <p>
                <span className="font-medium text-foreground">Sehari-hari:</span> sambung ke {DEVICE.hotspot}, buka{' '}
                <span className="text-foreground">{DEVICE.setupIp}</span>. Router bisa ditambahkan nanti di Pengaturan.
              </p>
            )}
          </div>
          <div>
            <button className={btn} onClick={finish}>
              Lihat Dashboard →
            </button>
          </div>
        </StepFrame>
      )}
    </div>
  )
}
