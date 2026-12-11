/*
 * Typed client for the device API (docs/API.md).
 *
 * Two transports, chosen at build time by VITE_DATA_SOURCE:
 *   - mock:   the simulator runs inside the page (no network, no device)
 *   - device: real HTTP to the ESP32 (same origin in production)
 */
import { API_BASE } from '../config'
import type { FeatureId } from '../data'
import type {
  ControlMode,
  DeviceInfo,
  DeviceStatus,
  FeatureHistory,
  FeatureStatus,
  NetworkConfig,
  NetworkPatch,
  NotifyConfig,
  NotifyPatch,
  NotifyTestResult,
  UnlockResult,
} from './types'

export interface RawResponse {
  status: number
  body: unknown
}

type Transport = (method: string, path: string, body?: unknown, token?: string | null) => Promise<RawResponse>

export class ApiError extends Error {
  status: number
  code: string
  constructor(status: number, code: string, message?: string) {
    super(message ?? code)
    this.status = status
    this.code = code
  }
}

/** Thrown when the device cannot be reached at all (router down, wrong network, timeout). */
export class OfflineError extends Error {
  original: unknown
  constructor(original?: unknown) {
    super('Alat tidak terjangkau')
    this.original = original
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function mockTransport(): Transport {
  // Loaded lazily so device builds never ship the simulator.
  const sim = import('./simulator').then((m) => m.createSimulator())
  return async (method, path, body, token) => {
    const s = await sim
    await sleep(120 + Math.random() * 120) // feel of a real round trip
    // JSON round-trip so the UI never shares objects with the simulator.
    const res = s.handle({ method, path, body: body === undefined ? undefined : JSON.parse(JSON.stringify(body)), token })
    return { status: res.status, body: JSON.parse(JSON.stringify(res.body)) }
  }
}

function httpTransport(base: string, timeoutMs = 6000): Transport {
  return async (method, path, body, token) => {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), timeoutMs)
    try {
      const res = await fetch(base + path, {
        method,
        headers: {
          Accept: 'application/json',
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: ctrl.signal,
        cache: 'no-store',
      })
      const text = await res.text()
      let parsed: unknown = null
      try {
        parsed = text ? JSON.parse(text) : null
      } catch {
        parsed = { error: 'bad_json', message: text.slice(0, 200) }
      }
      return { status: res.status, body: parsed }
    } catch (e) {
      throw new OfflineError(e)
    } finally {
      clearTimeout(timer)
    }
  }
}

export function createApi(transport: Transport) {
  let token: string | null = null

  async function call<T>(method: string, path: string, body?: unknown, okStatuses: number[] = []): Promise<T> {
    const res = await transport(method, `/api${path}`, body, token)
    if ((res.status >= 200 && res.status < 300) || okStatuses.includes(res.status)) return res.body as T
    const b = (res.body ?? {}) as { error?: string; message?: string }
    if (res.status === 401 && b.error === 'locked') token = null
    throw new ApiError(res.status, b.error ?? 'http_' + res.status, b.message)
  }

  return {
    get hasSession() {
      return token !== null
    },

    info: () => call<DeviceInfo>('GET', '/info'),
    status: () => call<DeviceStatus>('GET', '/status'),
    feature: (id: FeatureId) => call<FeatureStatus>('GET', `/features/${id}`),
    history: (id: FeatureId) => call<FeatureHistory>('GET', `/features/${id}/history`),

    async unlock(pin: string): Promise<UnlockResult> {
      // 401 / 429 are normal answers here (wrong PIN / temporarily blocked).
      const r = await call<UnlockResult>('POST', '/auth/unlock', { pin }, [401, 429])
      if (r.ok) token = r.token
      return r
    },
    async lock() {
      const t = token
      token = null
      if (t) await transport('POST', '/api/auth/lock', undefined, t).catch(() => undefined)
    },
    changePin: async (pin: string) => {
      await call('POST', '/auth/pin', { pin })
      token = null
    },

    setMode: (id: FeatureId, mode: ControlMode) => call<FeatureStatus>('POST', `/features/${id}/mode`, { mode }),
    setActuator: (id: FeatureId, index: number, on: boolean) =>
      call<FeatureStatus>('POST', `/features/${id}/actuators/${index}`, { on }),
    setStopped: (id: FeatureId, stopped: boolean) => call<FeatureStatus>('POST', `/features/${id}/stop`, { stopped }),

    network: () => call<NetworkConfig>('GET', '/network'),
    updateNetwork: (patch: NetworkPatch) => call<NetworkConfig>('PUT', '/network', patch),

    notify: () => call<NotifyConfig>('GET', '/notify'),
    updateNotify: (patch: NotifyPatch) => call<NotifyConfig>('PUT', '/notify', patch),
    // 502 = Telegram answered with an error; the body says why.
    testNotify: () => call<NotifyTestResult>('POST', '/notify/test', {}, [502]),

    completeSetup: (cfg: { pin: string; mode: 'router' | 'ap'; ssid: string | null; pass?: string; name?: string }) =>
      call('POST', '/setup/complete', cfg),
  }
}

export type DeviceApi = ReturnType<typeof createApi>

// Compared inline (not via IS_MOCK) so the bundler sees a constant and drops the
// simulator chunk from device builds entirely.
export const api: DeviceApi = createApi(
  import.meta.env.VITE_DATA_SOURCE === 'device' ? httpTransport(API_BASE) : mockTransport(),
)
