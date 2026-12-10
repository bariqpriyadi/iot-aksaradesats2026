/*
 * Build-time environment. Set by the Vite mode (.env.<mode> files):
 *
 *   mode         APP_ENV       DATA_SOURCE  where it runs
 *   development  development   mock         laptop, `pnpm dev`
 *   esp          development   device       laptop, `pnpm dev:esp` → mock server or real ESP32
 *   staging      staging       mock         staging.<domain>
 *   demo         demo          mock         demo.<domain> (public simulation)
 *   production   production    device       inside the ESP32 (192.168.4.1 / bioflok.local)
 */

export type AppEnv = 'development' | 'staging' | 'demo' | 'production'
export type DataSource = 'mock' | 'device'

const env = import.meta.env

export const APP_ENV: AppEnv = (env.VITE_APP_ENV as AppEnv | undefined) ?? 'development'
export const DATA_SOURCE: DataSource = env.VITE_DATA_SOURCE === 'device' ? 'device' : 'mock'
export const IS_MOCK = DATA_SOURCE === 'mock'

/** Base URL of the device API. Empty = same origin (the ESP32 serves both the page and /api). */
export const API_BASE: string = env.VITE_API_BASE ?? ''

/** How often the dashboard polls /api/status, in ms. */
export const POLL_MS = Number(env.VITE_POLL_MS ?? 3000)

export const BUILD_INFO = {
  version: env.VITE_APP_VERSION ?? 'dev',
  commit: env.VITE_COMMIT ?? '',
}
