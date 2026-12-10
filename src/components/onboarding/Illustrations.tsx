import { DEVICE } from './device'

/** Control box: hold SETUP for 5 s (ring fills), LED blinks blue. */
export function DeviceHoldIllo() {
  return (
    <svg viewBox="0 0 200 128" className="h-auto w-full max-w-[220px]" aria-hidden="true">
      <rect x="30" y="12" width="140" height="104" rx="14" className="fill-surface stroke-border" strokeWidth="2" />
      <rect x="44" y="26" width="64" height="10" rx="3" className="fill-border" />
      <text x="44" y="56" className="fill-muted-foreground" style={{ font: '600 9px system-ui' }}>
        LED
      </text>
      <circle cx="56" cy="74" r="12" className="fill-accent/15" />
      <circle cx="56" cy="74" r="7" className="fill-accent" style={{ animation: 'bfk-blink 0.8s steps(1) infinite' }} />
      <text x="104" y="56" className="fill-muted-foreground" style={{ font: '600 9px system-ui' }}>
        SETUP
      </text>
      <circle
        cx="124"
        cy="80"
        r="17"
        fill="none"
        className="stroke-primary"
        strokeWidth="4"
        pathLength={100}
        strokeDasharray="100"
        strokeLinecap="round"
        transform="rotate(-90 124 80)"
        style={{ animation: 'bfk-hold 5s linear infinite' }}
      />
      <g style={{ animation: 'bfk-press 5s ease-in-out infinite' }}>
        <circle cx="124" cy="80" r="11" className="fill-primary-strong" />
      </g>
      <text x="100" y="112" textAnchor="middle" className="fill-foreground" style={{ font: '700 10px system-ui' }}>
        tahan 5 detik
      </text>
    </svg>
  )
}

/** Phone WiFi settings with the device hotspot highlighted. */
export function PhoneWifiIllo() {
  return (
    <svg viewBox="0 0 120 150" className="h-auto w-full max-w-[120px]" aria-hidden="true">
      <rect x="14" y="4" width="92" height="142" rx="14" className="fill-card stroke-foreground/70" strokeWidth="3" />
      <text x="26" y="28" className="fill-foreground" style={{ font: '700 9px system-ui' }}>
        WiFi
      </text>
      <rect x="22" y="38" width="76" height="20" rx="5" className="fill-muted" />
      <rect x="22" y="62" width="76" height="24" rx="5" className="fill-primary/15 stroke-primary" strokeWidth="1.5" />
      <text x="28" y="77" className="fill-foreground" style={{ font: '700 6.4px system-ui' }}>
        {DEVICE.hotspot}
      </text>
      <rect x="22" y="90" width="76" height="20" rx="5" className="fill-muted" />
      <rect x="22" y="114" width="76" height="20" rx="5" className="fill-muted" />
    </svg>
  )
}
