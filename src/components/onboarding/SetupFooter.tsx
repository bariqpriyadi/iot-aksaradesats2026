import { DEVICE } from './device'
import binaDesaLogo from '../../assets/bina-desa-logo.webp'

/*
 * Footer of the setup pages: partner logos, plus the device WiFi details on
 * desktop.
 *
 * Adding a logo: drop an image into src/assets/footer-logos/. Files are shown
 * in name order, so prefix them with a number (08-nama-logo.webp); 99-km-itera
 * stays last in the folder. The Bina Desa logo with its name is always added
 * after them, rightmost. The name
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
      <ul className="flex flex-wrap items-center justify-center gap-x-5 gap-y-4">
        {LOGOS.map((l) => (
          <li key={l.src}>
            <img src={l.src} alt={l.alt} className="h-9 w-auto object-contain" loading="lazy" />
          </li>
        ))}
        {/* Bina Desa: emblem together with its name, never cropped. Always rightmost. */}
        <li className="flex items-center gap-2">
          <img src={binaDesaLogo} alt="Logo Bina Desa" className="h-10 w-10 object-contain" loading="lazy" />
          <span className="whitespace-nowrap text-base font-bold leading-none text-foreground">Bina Desa</span>
        </li>
      </ul>

      <dl className="mt-5 hidden justify-center gap-8 text-sm lg:flex">
        <div className="flex items-baseline gap-2">
          <dt className="text-xs font-bold uppercase tracking-wider text-foreground/70">WiFi alat</dt>
          <dd className="font-bold text-foreground">{DEVICE.hotspot}</dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="text-xs font-bold uppercase tracking-wider text-foreground/70">Alamat</dt>
          <dd className="font-bold text-foreground">{DEVICE.setupIp}</dd>
        </div>
      </dl>
    </footer>
  )
}
