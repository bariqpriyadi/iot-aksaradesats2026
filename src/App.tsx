import { useEffect, useState } from 'react'
import { ALERTS, type FeatureId, type Screen } from './data'
import Dashboard from './components/Dashboard'
import FeatureDetail from './components/FeatureDetail'
import Notifications from './components/Notifications'
import Onboarding from './components/Onboarding'
import Settings from './components/Settings'
import binaDesaLogo from './assets/bina-desa-logo.webp'
import { DEFAULT_NET, SecurityProvider, useSecurity, type NetConfig } from './security'
import { IconLock, IconUnlock } from './components/onboarding/Icons'
import { DEVICE, fmt } from './components/onboarding/device'

const NAV: { name: Screen['name']; label: string; glyph: string }[] = [
  { name: 'dashboard', label: 'Dashboard', glyph: '⌂' },
  { name: 'notifications', label: 'Notifikasi', glyph: '◔' },
  { name: 'settings', label: 'Pengaturan', glyph: '⚙' },
]

export default function App() {
  return (
    <SecurityProvider>
      <Shell />
    </SecurityProvider>
  )
}

function Shell() {
  const sec = useSecurity()
  const [net, setNet] = useState<NetConfig>(DEFAULT_NET)
  const [paired, setPaired] = useState(false)
  const [screen, setScreen] = useState<Screen>({ name: 'dashboard' })
  const [dark, setDark] = useState(false)
  // Global LAN reachability — flip to false to preview the router-down fallback.
  const [lanUp] = useState(true)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])

  if (!paired) {
    return (
      <Onboarding
        onDone={(cfg) => {
          setNet(cfg)
          setPaired(true)
          setScreen({ name: 'dashboard' })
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
                {n.glyph}
                {n.name === 'notifications' && ALERTS.length > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 grid h-4 w-4 place-items-center rounded-full bg-warning text-[9px] font-bold text-primary-foreground">
                    {ALERTS.length}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>
        <div className="flex flex-col items-center gap-3">
          <button
            title={dark ? 'Mode terang' : 'Mode gelap'}
            onClick={() => setDark((d) => !d)}
            className={railBtn(false)}
          >
            {dark ? '☀' : '☾'}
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
          {screen.name === 'settings' && <Settings onReset={() => setPaired(false)} net={net} onNetChange={setNet} />}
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

      {/* Bottom nav — mobile */}
      <nav className="glass fixed inset-x-3 bottom-3 z-40 flex items-center gap-1 rounded-3xl px-2 py-2 sm:inset-x-4 sm:bottom-4 lg:hidden">
        {NAV.map((n) => (
          <button
            key={n.name}
            onClick={() => setScreen({ name: n.name } as Screen)}
            className={mobileBtn(screen.name === n.name)}
          >
            <span className="relative text-xl leading-none">
              {n.glyph}
              {n.name === 'notifications' && ALERTS.length > 0 && (
                <span className="absolute -right-2 -top-1 grid h-3.5 w-3.5 place-items-center rounded-full bg-warning text-[8px] font-bold text-primary-foreground">
                  {ALERTS.length}
                </span>
              )}
            </span>
            {n.label}
          </button>
        ))}
        <button onClick={() => setDark((d) => !d)} className={mobileBtn(false)}>
          <span className="text-xl leading-none">{dark ? '☀' : '☾'}</span>
          {dark ? 'Terang' : 'Gelap'}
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
