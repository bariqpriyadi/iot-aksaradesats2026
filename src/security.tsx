import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import PinInput from './components/PinInput'
import { Portal } from './components/ui'
import { IconLock } from './components/onboarding/Icons'
import { DEVICE, fmt } from './components/onboarding/device'
import { api } from './api/client'
import { useDevice } from './api/DeviceProvider'
import { IS_MOCK } from './config'

/*
 * Control lock. Everything that changes the device (actuators, mode, schedules,
 * network, PIN) goes through requirePin(); monitoring stays open.
 *
 * The PIN is checked by the device (POST /api/auth/unlock), which also keeps the
 * lockout counter and answers with a session token. Every control endpoint
 * verifies that token server-side. In mock builds the simulator plays the device.
 */

const MAX_ATTEMPTS = 5

type Pending = { reason: string; action: () => void }

type Security = {
  unlocked: boolean
  secondsLeft: number
  requirePin: (reason: string, action: () => void) => void
  lock: () => void
  setPin: (pin: string) => Promise<void>
  isDefaultPin: boolean
}

const Ctx = createContext<Security | null>(null)

export function useSecurity() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useSecurity must be used inside <SecurityProvider>')
  return v
}

export function SecurityProvider({ children }: { children: ReactNode }) {
  const device = useDevice()
  const [defaultPinOverride, setDefaultPinOverride] = useState<boolean | null>(null)
  const [until, setUntil] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [pending, setPending] = useState<Pending | null>(null)
  const [attemptsLeft, setAttemptsLeft] = useState(MAX_ATTEMPTS)
  const [blockedUntil, setBlockedUntil] = useState<number | null>(null)

  const unlocked = until !== null && until > now
  const secondsLeft = unlocked ? Math.ceil((until - now) / 1000) : 0
  const blockedLeft = blockedUntil && blockedUntil > now ? Math.ceil((blockedUntil - now) / 1000) : 0

  useEffect(() => {
    if (!until && !blockedUntil) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [until, blockedUntil])

  useEffect(() => {
    if (until && until <= now) setUntil(null)
  }, [until, now])

  const requirePin = useCallback(
    (reason: string, action: () => void) => {
      if (until && until > Date.now()) {
        // Activity extends the session (the device extends its token the same way).
        setUntil((u) => (u ? Math.max(u, Date.now() + 5 * 60 * 1000) : u))
        action()
        return
      }
      setPending({ reason, action })
    },
    [until],
  )

  const tryPin = async (entered: string): Promise<boolean> => {
    let r
    try {
      r = await api.unlock(entered)
    } catch {
      // Device unreachable: keep the dialog open, the banner explains why.
      return false
    }
    const t = Date.now()
    setNow(t)
    if (r.ok) {
      setAttemptsLeft(MAX_ATTEMPTS)
      setUntil(t + r.expiresIn * 1000)
      const p = pending
      setPending(null)
      p?.action()
      return true
    }
    setAttemptsLeft(r.attemptsLeft || MAX_ATTEMPTS)
    if (r.retryAfter > 0) setBlockedUntil(t + r.retryAfter * 1000)
    return false
  }

  const value: Security = {
    unlocked,
    secondsLeft,
    requirePin,
    lock: () => {
      setUntil(null)
      void api.lock()
    },
    setPin: async (p) => {
      await api.changePin(p)
      setUntil(null)
      setDefaultPinOverride(false)
    },
    isDefaultPin: defaultPinOverride ?? device.info?.defaultPin ?? false,
  }

  return (
    <Ctx.Provider value={value}>
      {children}
      {pending && (
        <PinModal
          reason={pending.reason}
          attemptsLeft={attemptsLeft}
          blockedLeft={blockedLeft}
          showDemoHint={IS_MOCK && value.isDefaultPin}
          onTry={tryPin}
          onClose={() => setPending(null)}
        />
      )}
    </Ctx.Provider>
  )
}

function PinModal({
  reason,
  attemptsLeft,
  blockedLeft,
  showDemoHint,
  onTry,
  onClose,
}: {
  reason: string
  attemptsLeft: number
  blockedLeft: number
  showDemoHint: boolean
  onTry: (pin: string) => Promise<boolean>
  onClose: () => void
}) {
  const [value, setValue] = useState('')
  const [error, setError] = useState(false)

  const [checking, setChecking] = useState(false)

  const change = async (v: string) => {
    if (checking) return
    setError(false)
    setValue(v)
    if (v.length === 4) {
      setChecking(true)
      const ok = await onTry(v)
      setChecking(false)
      if (!ok) {
        setError(true)
        setValue('')
      }
    }
  }

  return (
    <Portal>
      <div
        className="fixed inset-0 z-[60] flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-sm"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pin-title"
      >
        <div
          className="bfk-rise w-full max-w-sm rounded-2xl border border-border bg-card p-7 text-center shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">
            <IconLock />
          </div>
          <h3 id="pin-title" className="font-display text-2xl">
            Masukkan PIN
          </h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Diperlukan untuk: <span className="font-medium text-foreground">{reason}</span>
          </p>

          {blockedLeft > 0 ? (
            <div className="mt-6 rounded-xl border border-alert/30 bg-alert/10 p-4 text-sm text-foreground">
              <div className="font-semibold">Terlalu banyak PIN salah</div>
              <div className="mt-1 text-muted-foreground">
                Coba lagi dalam <span className="font-semibold tabular-nums text-foreground">{fmt(blockedLeft)}</span>.
              </div>
            </div>
          ) : (
            <div className="mt-6">
              <PinInput id="pin-unlock" label="PIN 4 angka" value={value} onChange={change} error={error} autoFocus />
              <p className={`mt-3 min-h-5 text-sm ${error ? 'text-alert' : 'text-muted-foreground'}`}>
                {checking
                  ? 'Memeriksa PIN di alat…'
                  : error
                  ? `PIN salah. Sisa ${attemptsLeft} percobaan sebelum dikunci sementara.`
                  : 'Kontrol tetap terbuka 5 menit, lalu terkunci sendiri.'}
              </p>
            </div>
          )}

          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
            Lupa PIN? Tahan tombol SETUP di alat selama 10 detik untuk membuat PIN baru. Hanya bisa dilakukan di
            lokasi alat.
          </p>
          {showDemoHint && <p className="mt-2 text-[11px] text-muted-foreground/70">demo · PIN bawaan 2468</p>}
          <button className="mt-4 h-11 px-4 text-sm font-medium text-muted-foreground hover:text-foreground" onClick={onClose}>
            Batal
          </button>
        </div>
      </div>
    </Portal>
  )
}

export type NetConfig = {
  /** 'router' = joined the site router (hotspot stays on as backup); 'ap' = device WiFi only */
  mode: 'router' | 'ap'
  ssid: string | null
  apPass: string
  apOn: boolean
}

export const DEFAULT_NET: NetConfig = { mode: 'router', ssid: 'Kolam-Rumah', apPass: DEVICE.hotspotPass, apOn: true }
