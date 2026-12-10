import { APP_ENV, BUILD_INFO, DATA_SOURCE } from '../config'

/*
 * Small corner ribbon so nobody mistakes a demo or staging page for the real
 * device. Hidden in production (the build that runs on the ESP32).
 */
const LABEL: Record<string, { text: string; cls: string }> = {
  demo: { text: 'DEMO · data simulasi', cls: 'bg-primary text-primary-foreground' },
  staging: { text: 'STAGING', cls: 'bg-warning text-primary-foreground' },
  development: { text: 'DEV', cls: 'bg-foreground text-background' },
}

export default function EnvBadge() {
  if (APP_ENV === 'production') return null
  const l = LABEL[APP_ENV] ?? LABEL.development
  const extra = APP_ENV === 'demo' ? '' : ` · ${DATA_SOURCE === 'mock' ? 'simulasi' : 'alat'}`
  const title = [`env: ${APP_ENV}`, `data: ${DATA_SOURCE}`, `versi: ${BUILD_INFO.version}`, BUILD_INFO.commit && `commit: ${BUILD_INFO.commit}`]
    .filter(Boolean)
    .join('\n')
  return (
    <div
      title={title}
      className={`pointer-events-auto fixed right-2 top-2 z-[70] select-none rounded-full px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider opacity-80 shadow-md ${l.cls}`}
    >
      {l.text}
      {extra}
    </div>
  )
}
