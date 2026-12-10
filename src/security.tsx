import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import PinInput from './components/PinInput'
import { Portal } from './components/ui'
import { IconLock } from './components/onboarding/Icons'
import { DEVICE, fmt } from './components/onboarding/device'

/*
 * Control lock. Everything that changes the device (actuators, mode, schedules,
 * network, PIN) goes through requirePin(); monitoring stays open.
 *
 * NOTE: this is the UI half only. On the real ESP32 every control endpoint must
 * verify the PIN/session token server-side, otherwise the API could be called
 * directly. The lockout counter must also live on the device.
 */

const SESSION_SECONDS = 5 * 60
const MAX_ATTEMPTS = 5
const DEFAULT_PIN = '2468'

type Pending = { reason: string; action: () => void }

type Security = {
  unlocked: boolean
  secondsLeft: number
  requirePin: (reason: string, action: () => void) => void
  lock: () => void
  setPin: (pin: string) => void
  isDefaultPin: boolean
}

const Ctx = createContext<Security | null>(null)

export function useSecurity() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useSecurity must be used inside <SecurityProvider>')
  return v
}

export function SecurityProvider({ children }: { children: ReactNode }) {
  const [pin, setPinState] = useState(DEFAULT_PIN)
  const [until, setUntil] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [pending, setPending] = useState<Pending | null>(null)
  const [fails, setFails] = useState(0)
  const [lockouts, setLockouts] = useState(0)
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
        // Activity extends the session.
        setUntil(Date.now() + SESSION_SECONDS * 1000)
        action()
        return
      }
      setPending({ reason, action })
    },
    [until],
  )

  const tryPin = (entered: string) => {
    if (entered === pin) {
      setFails(0)
      setLockouts(0)
      const t = Date.now()
      setNow(t)
      setUntil(t + SESSION_SECONDS * 1000)
      const p = pending
      setPending(null)
      p?.action()
      return true
    }
    const f = fails + 1
    if (f >= MAX_ATTEMPTS) {
      // 1 min, 2 min, 4 min … so guessing all 10 000 PINs takes weeks.
      const t = Date.now()
      setNow(t)
      setBlockedUntil(t + 60_000 * 2 ** lockouts)
      setLockouts((l) => l + 1)
      setFails(0)
    } else setFails(f)
    return false
  }

  const value: Security = {
    unlocked,
    secondsLeft,
    requirePin,
    lock: () => setUntil(null),
    setPin: (p) => {
      setPinState(p)
      setUntil(null)
    },
    isDefaultPin: pin === DEFAULT_PIN,
  }

  return (
    <Ctx.Provider value={value}>
      {children}
      {pending && (
        <PinModal
          reason={pending.reason}
          attemptsLeft={MAX_ATTEMPTS - fails}
          blockedLeft={blockedLeft}
          showDemoHint={pin === DEFAULT_PIN}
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
  onTry: (pin: string) => boolean
  onClose: () => void
}) {
  const [value, setValue] = useState('')
  const [error, setError] = useState(false)

  const change = (v: string) => {
    setError(false)
    setValue(v)
    if (v.length === 4) {
      const ok = onTry(v)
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
                {error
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
