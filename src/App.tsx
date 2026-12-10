import { useEffect, useState, type ReactNode } from 'react'
import { FEATURE_MAP, type FeatureId, type Screen } from './data'
import Dashboard from './components/Dashboard'
import FeatureDetail from './components/FeatureDetail'
import Notifications from './components/Notifications'
import Onboarding from './components/Onboarding'
import Settings from './components/Settings'
import binaDesaLogo from './assets/bina-desa-logo.webp'
import { DEFAULT_NET, SecurityProvider, useSecurity, type NetConfig } from './security'
import { IconBell, IconHelp, IconHome, IconLock, IconSettings, IconMoon, IconSun, IconUnlock } from './components/onboarding/Icons'
import HelpModal from './components/HelpModal'
import { DEVICE, fmt } from './components/onboarding/device'
import EnvBadge from './components/EnvBadge'
import { DeviceProvider, useDevice } from './api/DeviceProvider'
import { api } from './api/client'
import { IS_MOCK } from './config'

const APP_TITLE = 'IoT Bina Desa'

const NAV: { name: Screen['name']; label: string; Icon: (p: { className?: string }) => ReactNode }[] = [
  { name: 'dashboard', label: 'Dashboard', Icon: IconHome },
  { name: 'notifications', label: 'Notifikasi', Icon: IconBell },
  { name: 'settings', label: 'Pengaturan', Icon: IconSettings },
]

export default function App() {
  return (
    <DeviceProvider>
      <SecurityProvider>
        <Shell />
        <EnvBadge />
      </SecurityProvider>
    </DeviceProvider>
  )
}

function Shell() {
  const sec = useSecurity()
  const device = useDevice()
  const [net, setNet] = useState<NetConfig>(DEFAULT_NET)
  const [helpOpen, setHelpOpen] = useState(false)
  // Mock builds always start at onboarding, like the Figma prototype. On the real
  // device, onboarding shows only while the unit is in setup mode.
  const [pairedOverride, setPairedOverride] = useState<boolean | null>(IS_MOCK ? false : null)
  const paired = pairedOverride ?? (device.info ? !device.info.setupMode : true)
  const [screen, setScreen] = useState<Screen>({ name: 'dashboard' })
  const [dark, setDark] = useState(false)
  // Device reachability: false after two missed polls → router-down banner.
  const lanUp = device.connected
  const alertCount = device.status?.alerts.length ?? 0

  // Keep the local network view in step with the device.
  useEffect(() => {
    if (!paired) return
    api
      .network()
      .then((n) =>
        setNet((cur) => ({
          ...cur,
          mode: n.mode,
          ssid: n.ssid,
          apOn: n.apOn,
          // The device never sends the password itself, only whether it is still the sticker one.
          apPass: n.apPassIsDefault ? DEVICE.hotspotPass : cur.apPass !== DEVICE.hotspotPass ? cur.apPass : '(diganti)',
        })),
      )
      .catch(() => undefined)
  }, [paired])

  const changeNet = (next: NetConfig) => {
    const patch: { apOn?: boolean; apPass?: string } = {}
    if (next.apOn !== net.apOn) patch.apOn = next.apOn
    if (next.apPass !== net.apPass) patch.apPass = next.apPass
    setNet(next)
    if (Object.keys(patch).length) api.updateNetwork(patch).catch(() => setNet(net))
  }

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])

  // Browser tab title: "IoT Bina Desa" during setup, "<Halaman> | IoT Bina Desa" after.
  useEffect(() => {
    const page = !paired
      ? null
      : screen.name === 'dashboard'
        ? 'Home'
        : screen.name === 'feature'
          ? FEATURE_MAP[screen.id].name
          : screen.name === 'notifications'
            ? 'Notifikasi'
            : screen.name === 'settings'
              ? 'Pengaturan'
              : null
    document.title = page ? `${page} | ${APP_TITLE}` : APP_TITLE
  }, [paired, screen])

  if (!paired) {
    return (
      <Onboarding
        onDone={(cfg, setup) => {
          setNet(cfg)
          setPairedOverride(true)
          setScreen({ name: 'dashboard' })
          api
            .completeSetup({ pin: setup.pin, mode: cfg.mode, ssid: cfg.ssid, name: setup.name })
            .then(() => device.refresh({ reloadInfo: true }))
            .catch(() => undefined)
        }}
      />
    )
  }

  const openFeature = (id: FeatureId) => setScreen({ name: 'feature', id })

  const railBtn = (active: boolean) =>
    `relative flex h-11 w-11 items-center justify-center rounded-2xl text-lg transition ${
      active
        ? 'bg-primary text-primary-foreground shadow-lg'
        : 'text-muted-foreground hover:bg-foreground/5 hover:text-foreground'
    }`

  const mobileBtn = (active: boolean) =>
    `relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[10px] transition ${
      active ? 'text-primary' : 'text-muted-foreground'
    }`

  return (
    <div className="flex min-h-screen gap-4 p-3 sm:p-4 lg:gap-5 lg:p-5">
      {/* Icon rail — desktop */}
      <aside className="glass sticky top-5 hidden h-[calc(100vh-2.5rem)] w-[76px] flex-col items-center justify-between rounded-3xl py-6 lg:flex">
        <div className="flex flex-col items-center gap-6">
          <div className="flex h-11 w-11 items-center justify-center">
            <img src={binaDesaLogo} alt="Logo Bina Desa" className="h-full w-full object-contain drop-shadow-sm" />
          </div>
          <nav className="flex flex-col gap-2">
            {NAV.map((n) => (
              <button
                key={n.name}
                title={n.label}
                onClick={() => setScreen({ name: n.name } as Screen)}
                className={railBtn(screen.name === n.name)}
              >
                <n.Icon />
                {n.name === 'notifications' && alertCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 grid h-4 w-4 place-items-center rounded-full bg-warning text-[9px] font-bold text-primary-foreground">
                    {alertCount}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>
        <div className="flex flex-col items-center gap-3">
          <button title="Bantuan" aria-label="Bantuan" onClick={() => setHelpOpen(true)} className={railBtn(helpOpen)}>
            <IconHelp />
          </button>
          <button
            title={dark ? 'Mode terang' : 'Mode gelap'}
            onClick={() => setDark((d) => !d)}
            className={railBtn(false)}
          >
            {dark ? <IconSun /> : <IconMoon />}
          </button>
          <button
            title={sec.unlocked ? `Kontrol terbuka · kunci sekarang (${fmt(sec.secondsLeft)})` : 'Kontrol terkunci'}
            onClick={() => (sec.unlocked ? sec.lock() : sec.requirePin('membuka kontrol', () => {}))}
            className={`flex h-14 w-11 flex-col items-center justify-center gap-0.5 rounded-2xl transition ${
              sec.unlocked ? 'bg-warning/15 text-warning' : 'text-muted-foreground hover:bg-foreground/5 hover:text-foreground'
            }`}
          >
            {sec.unlocked ? <IconUnlock /> : <IconLock />}
            <span className="text-[9px] font-semibold tabular-nums">{sec.unlocked ? fmt(sec.secondsLeft) : 'kunci'}</span>
          </button>
        </div>
      </aside>

      {/* Main panel */}
      <main className="glass relative min-w-0 flex-1 overflow-y-auto rounded-3xl">
        {!lanUp && (
          <div className="border-b border-alert/40 bg-alert/10 px-6 py-3 text-center text-sm text-foreground">
            Tidak bisa terhubung lewat router. Cadangan: sambungkan HP ke WiFi {DEVICE.hotspot}, lalu buka{' '}
            {DEVICE.setupIp}.
          </div>
        )}
        <div className="mx-auto max-w-6xl px-4 py-6 pb-28 sm:px-6 sm:py-9 lg:px-10 lg:pb-9">
          {screen.name === 'dashboard' && (
            <Dashboard onOpen={openFeature} onNotifications={() => setScreen({ name: 'notifications' })} />
          )}
          {screen.name === 'feature' && (
            <FeatureDetail
              id={screen.id}
              initialTab={screen.tab}
              onBack={() => setScreen({ name: 'dashboard' })}
            />
          )}
          {screen.name === 'notifications' && <Notifications onOpen={openFeature} />}
          {screen.name === 'settings' && <Settings onReset={() => setPairedOverride(false)} net={net} onNetChange={changeNet} />}
        </div>
      </main>

      {sec.unlocked && (
        <div
          role="status"
          className="bfk-rise fixed left-1/2 top-3 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full border border-warning/40 bg-card/95 py-1.5 pl-3 pr-1.5 text-sm text-foreground shadow-lg backdrop-blur"
        >
          <IconUnlock className="h-4 w-4 text-warning" />
          <span className="whitespace-nowrap">
            Kontrol terbuka · <b className="tabular-nums">{fmt(sec.secondsLeft)}</b>
          </span>
          <button onClick={sec.lock} className="rounded-full bg-foreground px-3 py-1 text-xs font-semibold text-background hover:opacity-90">
            Kunci
          </button>
        </div>
      )}

      {helpOpen && <HelpModal onClose={() => setHelpOpen(false)} />}

      {/* Bottom nav — mobile */}
      <nav className="glass fixed inset-x-3 bottom-3 z-40 flex items-center gap-1 rounded-3xl px-2 py-2 sm:inset-x-4 sm:bottom-4 lg:hidden">
        {NAV.map((n) => (
          <button
            key={n.name}
            onClick={() => setScreen({ name: n.name } as Screen)}
            className={mobileBtn(screen.name === n.name)}
          >
            <span className="relative leading-none">
              <n.Icon />
              {n.name === 'notifications' && alertCount > 0 && (
                <span className="absolute -right-2 -top-1 grid h-3.5 w-3.5 place-items-center rounded-full bg-warning text-[8px] font-bold text-primary-foreground">
                  {alertCount}
                </span>
              )}
            </span>
            {n.label}
          </button>
        ))}
        <button onClick={() => setDark((d) => !d)} className={mobileBtn(false)}>
          <span className="leading-none">{dark ? <IconSun /> : <IconMoon />}</span>
          {dark ? 'Terang' : 'Gelap'}
        </button>
        <button onClick={() => setHelpOpen(true)} className={mobileBtn(helpOpen)}>
          <span className="leading-none">
            <IconHelp />
          </span>
          Bantuan
        </button>
        <button
          onClick={() => (sec.unlocked ? sec.lock() : sec.requirePin('membuka kontrol', () => {}))}
          className={mobileBtn(false) + (sec.unlocked ? ' !text-warning' : '')}
        >
          <span className="leading-none">{sec.unlocked ? <IconUnlock /> : <IconLock />}</span>
          {sec.unlocked ? fmt(sec.secondsLeft) : 'Terkunci'}
        </button>
      </nav>
    </div>
  )
}
