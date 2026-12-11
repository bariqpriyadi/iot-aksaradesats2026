/*
 * Device API contract (v1). The ESP32 firmware, the mock server and the
 * in-browser simulator all speak exactly these shapes. Full description of the
 * endpoints: docs/API.md.
 */
import type { Alert, FeatureId, Level } from '../data.ts'

export const API_VERSION = 1

export type ControlMode = 'otomatis' | 'manual'

/** GET /api/info: identity of the unit; no PIN needed. */
export interface DeviceInfo {
  apiVersion: number
  deviceId: string
  name: string
  firmware: string
  /** true while the device has never been set up (or was reset): the UI shows onboarding. */
  setupMode: boolean
  hotspot: string
  host: string
  /** true while the control PIN is still the factory default. */
  defaultPin: boolean
}

/**
 * Sensor values per feature, as flat number maps so the firmware can fill them
 * with a fixed key list. Keys used today:
 *   air:        ph1, tds1, ph2, tds2, suhu, flow
 *   bioflok:    cycleDay, cycleDays, tankTemp, volume, volumeMax
 *   hidroponik: flow, onMinutesToday, nextSwitchSec
 *   surya:      battery
 */
export type Readings = Record<string, number>

export interface FeatureStatus {
  id: FeatureId
  online: boolean
  level: Level
  mode: ControlMode
  /** Emergency stop latched: all actuators of this feature are off until reset. */
  stopped: boolean
  keyStat: { value: string; unit: string; label: string }
  readings: Readings
  /** On/off per actuator, same order as ACTUATORS[id] in src/data.ts. */
  actuators: boolean[]
}

/** GET /api/status: everything the dashboard needs, polled every few seconds. */
export interface DeviceStatus {
  apiVersion: number
  /** Device clock, ISO 8601. */
  time: string
  features: FeatureStatus[]
  alerts: Alert[]
}

export interface HistoryLog {
  time: string
  msg: string
  level: Level
}

/** GET /api/features/:id/history: last 24 h. */
export interface FeatureHistory {
  /** Evenly spaced samples, oldest first. */
  series: number[]
  unit: string
  logs: HistoryLog[]
}

/** POST /api/auth/unlock */
export type UnlockResult =
  | { ok: true; token: string; expiresIn: number }
  | { ok: false; attemptsLeft: number; retryAfter: number }

export interface NetworkConfig {
  /** 'router' = joined the site router (hotspot stays on as backup); 'ap' = device WiFi only */
  mode: 'router' | 'ap'
  ssid: string | null
  apOn: boolean
  /** true while the hotspot password is still the one printed on the sticker. */
  apPassIsDefault: boolean
}

export interface NetworkPatch {
  apOn?: boolean
  apPass?: string
}

/** GET /api/notify: phone notifications through a Telegram bot. The bot token is never sent back. */
export interface NotifyConfig {
  enabled: boolean
  /** A bot token is stored on the device (its value is never returned). */
  hasToken: boolean
  /** Telegram chat ID: a person (positive number) or a group (negative, often -100…). */
  chatId: string
  /** Which levels are sent. */
  levels: { warning: boolean; alert: boolean }
  /** Also send a message when a problem is back to normal. */
  recovery: boolean
  /** Repeat an unresolved problem every N minutes; 0 = never repeat. */
  reminderMinutes: number
  /** During quiet hours only Bahaya (alert) is sent. Times are "HH:MM", device local time. */
  quiet: { enabled: boolean; start: string; end: string }
}

/** PUT /api/notify: any subset. botToken: a new token, or "" to delete the stored one. */
export type NotifyPatch = Partial<Omit<NotifyConfig, 'hasToken'>> & { botToken?: string }

/** POST /api/notify/test */
export type NotifyTestResult = { ok: true } | { ok: false; error: string; message: string }

export interface ApiError {
  error: string
  message?: string
}
