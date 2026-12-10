import itera from '../assets/partners/itera.webp'
import kemendiktisaintek from '../assets/partners/kemendiktisaintek.webp'

/*
 * Supporting-institution logos, ordered by precedence (ministry first), shown
 * to the LEFT of the Bina Desa mark.
 * Pending official files (add to src/assets/partners/ as WebP ±96 px, then list here):
 *   - Kemendiktisaintek Berdampak
 *   - KM ITERA
 *   - KKN ITERA
 */
const PARTNERS: { src: string; alt: string }[] = [
  { src: kemendiktisaintek, alt: 'Logo Kemendiktisaintek RI' },
  { src: itera, alt: 'Logo Institut Teknologi Sumatera (ITERA)' },
]

/**
 * Partner logos + Bina Desa logo + title.
 * Mobile: logos in one row with the title centred underneath.
 * ≥ sm: everything on one line, left-aligned.
 */
export default function BrandLockup({
  binaDesaSrc,
  variant = 'setup',
}: {
  binaDesaSrc: string
  variant?: 'setup' | 'display'
}) {
  const logo = 'h-9 w-9 object-contain'
  return (
    <div className="flex flex-col items-center gap-1.5 text-center sm:flex-row sm:gap-3 sm:text-left">
      <div className="flex items-center gap-2.5">
        <ul className="flex items-center gap-2.5" aria-label="Didukung oleh">
          {PARTNERS.map((p) => (
            <li key={p.alt}>
              <img src={p.src} alt={p.alt} title={p.alt.replace('Logo ', '')} className={logo} />
            </li>
          ))}
        </ul>
        <span className="h-7 w-px bg-border" aria-hidden="true" />
        <img src={binaDesaSrc} alt="Logo Bina Desa" className={`${logo} drop-shadow-sm`} />
      </div>
      <div className={variant === 'display' ? 'font-display text-lg leading-none' : 'text-base font-bold leading-none'}>
        Bina Desa
      </div>
    </div>
  )
}
