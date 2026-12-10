import { DEVICE } from './device'

/*
 * Footer of the setup pages: partner logos, plus the device WiFi details on
 * desktop.
 *
 * Adding a logo: drop an image into src/assets/footer-logos/. Files are shown
 * in name order, so prefix them with a number (07-nama-logo.webp); 99-km-itera
 * stays last (rightmost). The name
 * without the number becomes the alt text. Use a transparent PNG/WebP with
 * dark artwork, about 160 px tall.
 */
const files = import.meta.glob<string>('../../assets/footer-logos/*.{webp,png,svg,jpg,jpeg}', {
  eager: true,
  import: 'default',
})

const LOGOS = Object.entries(files)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([path, src]) => {
    const name = path
      .split('/')
      .pop()!
      .replace(/\.[^.]+$/, '')
      .replace(/^\d+[-_ ]*/, '')
      .replace(/[-_]+/g, ' ')
    return { src, alt: `Logo ${name}` }
  })

export default function SetupFooter() {
  return (
    <footer className="mt-12 border-t border-border pt-6">
      <div className="flex flex-col items-center gap-6 lg:flex-row lg:items-center lg:justify-between">
        <dl className="hidden shrink-0 gap-8 text-sm lg:flex">
          <div>
            <dt className="text-xs font-bold uppercase tracking-wider text-foreground/70">WiFi alat</dt>
            <dd className="mt-0.5 text-base font-bold text-foreground">{DEVICE.hotspot}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-wider text-foreground/70">Alamat</dt>
            <dd className="mt-0.5 text-base font-bold text-foreground">{DEVICE.setupIp}</dd>
          </div>
        </dl>

        <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-4 lg:justify-end">
          {LOGOS.map((l) => (
            <li key={l.src}>
              <img src={l.src} alt={l.alt} className="h-9 w-auto object-contain sm:h-10" loading="lazy" />
            </li>
          ))}
        </ul>
      </div>
    </footer>
  )
}
