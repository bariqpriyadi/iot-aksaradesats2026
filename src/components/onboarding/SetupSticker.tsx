import binaDesaLogo from '../../assets/bina-desa-logo.webp'
import QrCode from './QrCode'
import { Portal } from '../ui'
import { DEVICE, hotspotQr } from './device'
import { IconPrinter, IconX } from './Icons'

/** Printable guide card for the control box (approx. 90 × 120 mm). */
export default function SetupSticker({ onClose }: { onClose: () => void }) {
  return (
    <Portal>
      <div
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 sm:items-center"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-label="Stiker panduan"
      >
        <div className="bfk-rise w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
          <div className="print-area overflow-hidden rounded-2xl border-2 border-[#0f2738] bg-white text-[#0f2738] shadow-2xl">
            <div className="flex items-center gap-3 bg-[#066895] px-4 py-3 text-white">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-white">
                <img src={binaDesaLogo} alt="" className="h-8 w-8 object-contain" />
              </span>
              <div className="leading-tight">
                <div className="text-base font-bold">Bina Desa</div>
                <div className="text-xs opacity-90">Pengontrol Bioflok · Panduan WiFi alat</div>
              </div>
            </div>

            <div className="flex gap-4 px-4 pt-4">
              <div className="shrink-0 text-center">
                <QrCode value={hotspotQr} size={112} label={`QR WiFi ${DEVICE.hotspot}`} />
                <div className="mt-1 text-[10px] font-semibold">Scan pakai kamera HP</div>
              </div>
              <dl className="min-w-0 space-y-2 text-sm">
                <div>
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-[#5d7384]">WiFi alat (selalu nyala)</dt>
                  <dd className="break-all font-bold">{DEVICE.hotspot}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-[#5d7384]">Password</dt>
                  <dd className="font-bold tracking-wide">{DEVICE.hotspotPass}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-[#5d7384]">Alamat alat</dt>
                  <dd className="font-bold">{DEVICE.setupIp}</dd>
                </div>
              </dl>
            </div>

            <ol className="space-y-1.5 px-4 py-4 text-[13px] leading-snug">
              {[
                ['Sambungkan HP ke WiFi di atas', '(atau scan QR). Pilih "Tetap tersambung".'],
                [`Buka ${DEVICE.setupIp}`, 'di browser HP.'],
                ['Alat baru?', 'Ikuti langkah setup: buat PIN, lalu pilih WiFi lokasi atau pakai WiFi alat saja.'],
                ['Sudah pakai router?', `Cukup buka ${DEVICE.host} dari WiFi lokasi.`],
              ].map(([a, b], i) => (
                <li key={i} className="flex gap-2">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#0f2738] text-[11px] font-bold text-white">
                    {i + 1}
                  </span>
                  <span>
                    <b>{a}</b> {b}
                  </span>
                </li>
              ))}
            </ol>

            <div className="border-t-2 border-dashed border-[#0f2738]/30 px-4 py-2.5 text-[11px] leading-snug">
              <b>Ganti router:</b> tahan SETUP 5 detik. <b>Lupa PIN:</b> tahan SETUP 10 detik. Jika password WiFi
              alat sudah diganti pemilik, password di stiker ini tidak berlaku.
            </div>
          </div>

          <div className="mt-3 flex gap-2">
            <button
              onClick={() => window.print()}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-primary-strong font-semibold text-white"
            >
              <IconPrinter /> Cetak stiker
            </button>
            <button
              onClick={onClose}
              className="flex h-12 items-center justify-center gap-2 rounded-xl border-2 border-white/40 bg-white/10 px-5 font-semibold text-white"
            >
              <IconX /> Tutup
            </button>
          </div>
        </div>
      </div>
    </Portal>
  )
}
