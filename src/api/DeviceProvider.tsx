import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { POLL_MS } from '../config'
import type { FeatureId } from '../data'
import { api } from './client'
import type { DeviceInfo, DeviceStatus, FeatureStatus } from './types'

/*
 * Polls the device and shares its state with the whole app.
 * `connected` drives the "router down" banner; `status` is null until the
 * first answer arrives.
 */

type Device = {
  info: DeviceInfo | null
  status: DeviceStatus | null
  connected: boolean
  lastSync: Date | null
  /** Poll now; with reloadInfo also re-read /api/info (after setup or a PIN change). */
  refresh: (opts?: { reloadInfo?: boolean }) => Promise<void>
  /** Apply a fresh FeatureStatus returned by a control call without waiting for the next poll. */
  applyFeature: (f: FeatureStatus) => void
  feature: (id: FeatureId) => FeatureStatus | undefined
}

const Ctx = createContext<Device | null>(null)

export function useDevice() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useDevice must be used inside <DeviceProvider>')
  return v
}

export function DeviceProvider({ children }: { children: ReactNode }) {
  const [info, setInfo] = useState<DeviceInfo | null>(null)
  const [status, setStatus] = useState<DeviceStatus | null>(null)
  const [connected, setConnected] = useState(true)
  const [lastSync, setLastSync] = useState<Date | null>(null)
  const fails = useRef(0)

  const refresh = useCallback(async (opts?: { reloadInfo?: boolean }) => {
    try {
      const [s, i] = await Promise.all([api.status(), info && !opts?.reloadInfo ? Promise.resolve(info) : api.info()])
      setStatus(s)
      if (i !== info) setInfo(i)
      setLastSync(new Date())
      setConnected(true)
      fails.current = 0
    } catch {
      // One missed poll is noise on a busy WiFi; two in a row means unreachable.
      fails.current += 1
      if (fails.current >= 2) setConnected(false)
    }
  }, [info])

  useEffect(() => {
    let stop = false
    let timer: ReturnType<typeof setTimeout>
    const loop = async () => {
      if (stop) return
      if (!document.hidden) await refresh()
      timer = setTimeout(loop, POLL_MS)
    }
    loop()
    const onVisible = () => !document.hidden && refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stop = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [refresh])

  const applyFeature = useCallback((f: FeatureStatus) => {
    setStatus((s) => (s ? { ...s, features: s.features.map((x) => (x.id === f.id ? f : x)) } : s))
  }, [])

  const feature = useCallback((id: FeatureId) => status?.features.find((f) => f.id === id), [status])

  return (
    <Ctx.Provider value={{ info, status, connected, lastSync, refresh, applyFeature, feature }}>{children}</Ctx.Provider>
  )
}
