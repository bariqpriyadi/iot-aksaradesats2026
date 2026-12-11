/*
 * Simulated Bina Desa device. Implements the same HTTP contract as the ESP32
 * firmware (docs/API.md) as a pure request handler, so it runs both
 *   - inside the browser (demo / staging / dev builds: no device needed), and
 *   - in the Node mock server (mock-server/server.ts), which the app talks to
 *     over real HTTP exactly like it would talk to the ESP32.
 *
 * Plain TypeScript with no DOM or Node APIs, and only erasable syntax, so Node
 * can run it directly with type stripping.
 */
import { ACTUATORS, ALERTS, FEATURES, SPARK, type Alert, type FeatureId, type Level } from '../data.ts'
import {
  API_VERSION,
  type ControlMode,
  type DeviceInfo,
  type DeviceStatus,
  type FeatureHistory,
  type FeatureStatus,
  type NetworkConfig,
  type NotifyConfig,
  type Readings,
  type UnlockResult,
} from './types.ts'

export interface SimRequest {
  method: string
  /** Path including the /api prefix, without query string. */
  path: string
  body?: unknown
  /** Value of the Bearer token, if any. */
  token?: string | null
}

export interface SimResponse {
  status: number
  body: unknown
}

export interface SimOptions {
  /** Start as a fresh, never-configured unit (onboarding first). Default true. */
  setupMode?: boolean
  /** Clock, injectable for tests. */
  now?: () => number
}

const DEFAULT_PIN = '2468'
const DEFAULT_AP_PASS = 'kolam-a3f7'
const SESSION_SECONDS = 5 * 60
const MAX_ATTEMPTS = 5
const FEATURE_IDS = FEATURES.map((f) => f.id)

const round = (v: number, d: number) => Math.round(v * 10 ** d) / 10 ** d
const isFeature = (id: string): id is FeatureId => (FEATURE_IDS as string[]).includes(id)

export function createSimulator(opts: SimOptions = {}) {
  const now = opts.now ?? (() => Date.now())
  const started = now()

  // Phone notifications (Telegram). The simulator stores the settings but never sends anything.
  const notify = {
    cfg: {
      enabled: false,
      chatId: '',
      levels: { warning: true, alert: true },
      recovery: true,
      reminderMinutes: 60,
      quiet: { enabled: false, start: '21:00', end: '05:00' },
    } as Omit<NotifyConfig, 'hasToken'>,
    token: '',
  }

  const state = {
    setupMode: opts.setupMode ?? true,
    pin: DEFAULT_PIN,
    apPass: DEFAULT_AP_PASS,
    net: { mode: 'router', ssid: 'Kolam-Rumah', apOn: true } as Omit<NetworkConfig, 'apPassIsDefault'>,
    sessions: new Map<string, number>(),
    fails: 0,
    lockouts: 0,
    blockedUntil: 0,
    features: Object.fromEntries(
      FEATURES.map((f) => [
        f.id,
        {
          online: f.online,
          mode: 'otomatis' as ControlMode,
          stopped: false,
          actuators: ACTUATORS[f.id].map((_, i) => (f.id === 'hidroponik' && i === 0) || (f.id === 'air' && i === 2)),
        },
      ]),
    ) as Record<FeatureId, { online: boolean; mode: ControlMode; stopped: boolean; actuators: boolean[] }>,
    alerts: ALERTS.map((a) => ({ ...a, at: alertTimeFromText(a.time) })) as Alert[],
  }

  /* ----------------------------- sensors ----------------------------- */

  // Smooth, deterministic wobble around the design's values: looks alive, stays
  // in the same ranges as the Figma prototype.
  const wave = (t: number, period: number, phase = 0) => Math.sin((t / period) * 2 * Math.PI + phase)

  function readings(id: FeatureId, t: number): Readings {
    const s = (t - started) / 1000
    switch (id) {
      case 'air':
        return {
          ph1: round(6.42 + 0.04 * wave(s, 47), 2),
          tds1: Math.round(600 + 8 * wave(s, 61, 1)),
          ph2: round(7.2 + 0.05 * wave(s, 53, 2), 2),
          tds2: Math.round(540 + 6 * wave(s, 71, 3)),
          suhu: round(28.3 + 0.2 * wave(s, 90, 1), 1),
          flow: state.features.air.actuators[2] && !state.features.air.stopped ? round(12 + 0.4 * wave(s, 13), 1) : 0,
        }
      case 'bioflok':
        return {
          cycleDay: 2,
          cycleDays: 3,
          tankTemp: round(30.1 + 0.15 * wave(s, 80), 1),
          volume: 18,
          volumeMax: 20,
        }
      case 'hidroponik': {
        const on = state.features.hidroponik.actuators[0] && !state.features.hidroponik.stopped
        return {
          flow: on ? round(8.4 + 0.3 * wave(s, 17), 1) : 0,
          onMinutesToday: 380 + Math.floor(s / 60),
          nextSwitchSec: Math.max(0, 432 - (Math.floor(s) % 900)),
        }
      }
      case 'surya':
        return { battery: 78 }
    }
  }

  function featureStatus(id: FeatureId, t: number): FeatureStatus {
    const f = FEATURES.find((x) => x.id === id)!
    const st = state.features[id]
    const r = readings(id, t)
    let level: Level = st.online ? 'normal' : 'offline'
    let keyStat = f.keyStat
    if (!st.online) keyStat = { value: '—', unit: '', label: 'Tidak terjangkau' }
    else if (id === 'air') {
      level = r.ph1 < 6.5 || r.ph2 < 6.5 || r.tds1 > 580 ? 'warning' : 'normal'
      keyStat = { value: r.ph1.toFixed(1), unit: 'pH', label: 'Kolam 1' }
    } else if (id === 'bioflok') {
      keyStat = { value: String(r.cycleDay), unit: `/ ${r.cycleDays}`, label: 'Hari siklus' }
    } else if (id === 'hidroponik') {
      keyStat = { value: r.flow > 0 ? 'ON' : 'OFF', unit: '', label: 'Pompa' }
    }
    if (st.online && st.stopped) level = 'alert'
    return {
      id,
      online: st.online,
      level,
      mode: st.mode,
      stopped: st.stopped,
      keyStat,
      readings: r,
      actuators: st.actuators.map((on) => on && !st.stopped),
    }
  }

  function history(id: FeatureId): FeatureHistory {
    if (!state.features[id].online) return { series: [], unit: '', logs: [] }
    const series = id === 'air' ? SPARK.ph : id === 'bioflok' ? SPARK.suhu : SPARK.do
    const unit = id === 'air' ? 'pH' : id === 'bioflok' ? '°C' : 'mg/L'
    return {
      series,
      unit,
      logs: [
        { time: '10:24', msg: 'pH turun ke 6.4', level: 'warning' },
        { time: '09:00', msg: 'Dosis otomatis dijalankan', level: 'normal' },
        { time: '06:00', msg: 'Siklus dimulai', level: 'normal' },
        { time: '21:30', msg: 'Valve sirkulasi ditutup', level: 'normal' },
        { time: '18:40', msg: 'Solenoid 2 lambat merespons', level: 'warning' },
      ],
    }
  }

  /* ------------------------------ auth ------------------------------- */

  let tokenSeq = 0
  function newToken() {
    tokenSeq += 1
    return `sim-${tokenSeq.toString(36)}-${Math.floor(now() % 1e9).toString(36)}`
  }

  function authed(token: string | null | undefined) {
    if (!token) return false
    const exp = state.sessions.get(token)
    if (!exp || exp <= now()) {
      state.sessions.delete(token ?? '')
      return false
    }
    // Activity extends the session, like the UI timer does.
    state.sessions.set(token, now() + SESSION_SECONDS * 1000)
    return true
  }

  function unlock(pin: unknown): SimResponse {
    const t = now()
    if (state.blockedUntil > t) {
      const res: UnlockResult = { ok: false, attemptsLeft: 0, retryAfter: Math.ceil((state.blockedUntil - t) / 1000) }
      return { status: 429, body: res }
    }
    if (typeof pin === 'string' && pin === state.pin) {
      state.fails = 0
      state.lockouts = 0
      const token = newToken()
      state.sessions.set(token, t + SESSION_SECONDS * 1000)
      const res: UnlockResult = { ok: true, token, expiresIn: SESSION_SECONDS }
      return { status: 200, body: res }
    }
    state.fails += 1
    if (state.fails >= MAX_ATTEMPTS) {
      // 1 min, 2 min, 4 min … so guessing all 10 000 PINs takes weeks.
      state.blockedUntil = t + 60_000 * 2 ** state.lockouts
      state.lockouts += 1
      state.fails = 0
      const res: UnlockResult = { ok: false, attemptsLeft: 0, retryAfter: Math.ceil((state.blockedUntil - t) / 1000) }
      return { status: 429, body: res }
    }
    const res: UnlockResult = { ok: false, attemptsLeft: MAX_ATTEMPTS - state.fails, retryAfter: 0 }
    return { status: 401, body: res }
  }

  /* ----------------------------- routing ----------------------------- */

  const ok = (body: unknown = { ok: true }): SimResponse => ({ status: 200, body })
  const err = (status: number, error: string, message?: string): SimResponse => ({
    status,
    body: { error, ...(message ? { message } : {}) },
  })
  const obj = (b: unknown) => (b && typeof b === 'object' ? (b as Record<string, unknown>) : {})
  const weakPin = (p: string) => /^(\d)\1{3}$/.test(p) || '0123456789'.includes(p) || '9876543210'.includes(p)

  function handle(req: SimRequest): SimResponse {
    const method = req.method.toUpperCase()
    const parts = req.path.replace(/^\/api\/?/, '').split('/').filter(Boolean)
    const body = obj(req.body)
    const t = now()
    const needAuth = () => (authed(req.token) ? null : err(401, 'locked', 'PIN diperlukan'))

    // GET /api/info
    if (method === 'GET' && parts[0] === 'info' && parts.length === 1) {
      const info: DeviceInfo = {
        apiVersion: API_VERSION,
        deviceId: 'bioflok-a3f7',
        name: 'Kolam Bioflok A',
        firmware: 'sim-1.0.0',
        setupMode: state.setupMode,
        hotspot: 'Bioflok-A3F',
        host: 'bioflok.local',
        defaultPin: state.pin === DEFAULT_PIN,
      }
      return ok(info)
    }

    // GET /api/status
    if (method === 'GET' && parts[0] === 'status' && parts.length === 1) {
      const status: DeviceStatus = {
        apiVersion: API_VERSION,
        time: new Date(t).toISOString(),
        features: FEATURE_IDS.map((id) => featureStatus(id, t)),
        alerts: state.alerts,
      }
      return ok(status)
    }

    // /api/auth/*
    if (parts[0] === 'auth' && method === 'POST') {
      if (parts[1] === 'unlock') return unlock(body.pin)
      if (parts[1] === 'lock') {
        if (req.token) state.sessions.delete(req.token)
        return ok()
      }
      if (parts[1] === 'pin') {
        const denied = needAuth()
        if (denied) return denied
        const pin = body.pin
        if (typeof pin !== 'string' || !/^\d{4}$/.test(pin)) return err(400, 'invalid_pin', 'PIN harus 4 angka')
        if (weakPin(pin)) return err(400, 'weak_pin', 'PIN terlalu mudah ditebak')
        state.pin = pin
        state.sessions.clear()
        return ok()
      }
    }

    // /api/features/:id/...
    if (parts[0] === 'features' && parts[1]) {
      const id = parts[1]
      if (!isFeature(id)) return err(404, 'not_found', 'Fitur tidak dikenal')
      const st = state.features[id]

      if (method === 'GET' && parts.length === 2) return ok(featureStatus(id, t))
      if (method === 'GET' && parts[2] === 'history') return ok(history(id))

      if (method === 'POST') {
        const denied = needAuth()
        if (denied) return denied
        if (!st.online) return err(503, 'offline', 'Alat tidak terjangkau')

        if (parts[2] === 'mode') {
          if (body.mode !== 'otomatis' && body.mode !== 'manual') return err(400, 'invalid_mode')
          st.mode = body.mode
          return ok(featureStatus(id, t))
        }
        if (parts[2] === 'stop') {
          st.stopped = body.stopped !== false
          if (st.stopped) st.actuators = st.actuators.map(() => false)
          return ok(featureStatus(id, t))
        }
        if (parts[2] === 'actuators' && parts[3] !== undefined) {
          const i = Number(parts[3])
          if (!Number.isInteger(i) || i < 0 || i >= st.actuators.length) return err(404, 'not_found', 'Aktuator tidak dikenal')
          if (st.stopped) return err(409, 'stopped', 'Tombol darurat aktif. Reset dulu.')
          st.actuators[i] = body.on === true
          return ok(featureStatus(id, t))
        }
      }
    }

    // /api/network
    if (parts[0] === 'network' && parts.length === 1) {
      const view = (): NetworkConfig => ({ ...state.net, apPassIsDefault: state.apPass === DEFAULT_AP_PASS })
      if (method === 'GET') return ok(view())
      if (method === 'PUT') {
        const denied = needAuth()
        if (denied) return denied
        if (body.apPass !== undefined) {
          if (typeof body.apPass !== 'string' || body.apPass.length < 8) return err(400, 'invalid_password', 'Minimal 8 karakter')
          state.apPass = body.apPass
        }
        if (body.apOn !== undefined) {
          if (state.net.mode === 'ap' && body.apOn === false) return err(409, 'ap_required', 'WiFi alat tidak bisa dimatikan tanpa router')
          state.net.apOn = body.apOn === true
        }
        return ok(view())
      }
    }

    // /api/notify, /api/notify/test
    if (parts[0] === 'notify') {
      const view = (): NotifyConfig => ({ ...notify.cfg, hasToken: notify.token !== '' })
      if (method === 'GET' && parts.length === 1) return ok(view())
      if (method === 'PUT' && parts.length === 1) {
        const denied = needAuth()
        if (denied) return denied
        const next = structuredClone(notify.cfg)
        let token = notify.token
        if (body.botToken !== undefined) {
          const t = String(body.botToken).trim()
          if (t !== '' && !TELEGRAM_TOKEN.test(t)) return err(400, 'invalid_token', 'Format token bot tidak dikenali')
          token = t
        }
        if (body.chatId !== undefined) {
          const c = String(body.chatId).trim()
          if (c !== '' && !/^-?\d{5,20}$/.test(c)) return err(400, 'invalid_chat', 'Chat ID harus berupa angka')
          next.chatId = c
        }
        const obj = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : null)
        const levels = obj(body.levels)
        if (body.levels !== undefined) {
          if (!levels) return err(400, 'invalid_levels', 'levels harus objek')
          next.levels = { warning: levels.warning === true, alert: levels.alert === true }
        }
        if (body.recovery !== undefined) next.recovery = body.recovery === true
        if (body.reminderMinutes !== undefined) {
          const m = Number(body.reminderMinutes)
          if (!Number.isInteger(m) || m < 0 || m > 1440) return err(400, 'invalid_reminder', 'Pengingat 0–1440 menit')
          next.reminderMinutes = m
        }
        if (body.quiet !== undefined) {
          const q = obj(body.quiet)
          const hhmm = /^([01]\d|2[0-3]):[0-5]\d$/
          if (!q || !hhmm.test(String(q.start)) || !hhmm.test(String(q.end))) return err(400, 'invalid_time', 'Format jam HH:MM')
          next.quiet = { enabled: q.enabled === true, start: String(q.start), end: String(q.end) }
        }
        if (body.enabled !== undefined) next.enabled = body.enabled === true
        if (next.enabled && (token === '' || next.chatId === '')) {
          return err(409, 'not_configured', 'Isi token bot dan chat ID dulu')
        }
        notify.cfg = next
        notify.token = token
        return ok(view())
      }
      if (method === 'POST' && parts[1] === 'test') {
        const denied = needAuth()
        if (denied) return denied
        if (notify.token === '' || notify.cfg.chatId === '') {
          return err(409, 'not_configured', 'Isi token bot dan chat ID dulu')
        }
        // The real device calls Telegram here; the simulator pretends it worked.
        return ok({ ok: true })
      }
    }

    // /api/setup/*: only while the unit is in setup mode (no PIN exists yet).
    if (parts[0] === 'setup') {
      if (!state.setupMode) return err(403, 'not_in_setup', 'Alat sudah di-setup. Tahan tombol SETUP 5 detik untuk setup ulang.')
      if (method === 'GET' && parts[1] === 'scan') {
        return ok({
          networks: [
            { ssid: 'Kolam-Rumah', rssi: -48, secure: true },
            { ssid: 'Warung Bu Sri', rssi: -67, secure: true },
            { ssid: 'Balai Desa', rssi: -74, secure: false },
          ],
        })
      }
      if (method === 'POST' && parts[1] === 'complete') {
        const pin = body.pin
        if (typeof pin !== 'string' || !/^\d{4}$/.test(pin) || weakPin(pin)) return err(400, 'invalid_pin')
        const mode = body.mode === 'ap' ? 'ap' : 'router'
        state.pin = pin
        state.net = { mode, ssid: mode === 'router' && typeof body.ssid === 'string' ? body.ssid : null, apOn: true }
        state.setupMode = false
        return ok()
      }
    }

    // Simulator-only: back to factory state (like holding SETUP for 10 s).
    if (method === 'POST' && parts[0] === 'sim' && parts[1] === 'reset') {
      state.setupMode = true
      state.pin = DEFAULT_PIN
      state.apPass = DEFAULT_AP_PASS
      state.sessions.clear()
      return ok()
    }

    return err(404, 'not_found', `${method} ${req.path}`)
  }

  return { handle }
}

export type Simulator = ReturnType<typeof createSimulator>

/** Shape of a token from @BotFather: "<bot id>:<35 chars>". */
const TELEGRAM_TOKEN = /^\d{6,12}:[A-Za-z0-9_-]{30,50}$/

/** "10:24 · Hari ini" / "18:40 · Kemarin" → ISO timestamp relative to now (demo data only). */
function alertTimeFromText(text: string): string | undefined {
  const m = /^(\d{1,2})[:.](\d{2})(?:\s*·\s*(.+))?$/.exec(text.trim())
  if (!m) return undefined
  const d = new Date()
  d.setHours(Number(m[1]), Number(m[2]), 0, 0)
  if (/kemarin/i.test(m[3] ?? '')) d.setDate(d.getDate() - 1)
  // Early in the day "10:24 · Hari ini" would be in the future: move it a day back.
  if (d.getTime() > Date.now()) d.setDate(d.getDate() - 1)
  return d.toISOString()
}
