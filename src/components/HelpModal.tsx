import { useEffect, type ReactNode } from 'react'
import { Portal, StatusBadge } from './ui'
import { IconHelp } from './onboarding/Icons'
import { DEVICE } from './onboarding/device'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <div className="space-y-1.5 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </section>
  )
}

export default function HelpModal({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <Portal>
      <div
        className="fixed inset-0 z-[60] flex items-end justify-center bg-foreground/40 backdrop-blur-sm sm:items-center sm:p-4"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-title"
      >
        <div
          className="bfk-rise flex max-h-[88vh] w-full max-w-lg flex-col rounded-t-3xl border border-border bg-card shadow-2xl sm:rounded-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <header className="flex items-center gap-3 border-b border-border px-6 py-4">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-primary/10 text-primary">
              <IconHelp />
            </span>
            <h2 id="help-title" className="flex-1 text-lg font-semibold text-foreground">
              Bantuan
            </h2>
            <button
              onClick={onClose}
              aria-label="Tutup bantuan"
              className="grid h-9 w-9 place-items-center rounded-full text-xl text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
            >
              ×
            </button>
          </header>

          <div className="space-y-5 overflow-y-auto px-6 py-5">
            <Section title="Membuka aplikasi">
              <p>
                Sambungkan HP ke WiFi lokasi, lalu buka <b className="text-foreground">{DEVICE.host}</b>.
              </p>
              <p>
                Jika router mati, sambungkan HP ke WiFi alat <b className="text-foreground">{DEVICE.hotspot}</b>, lalu buka{' '}
                <b className="text-foreground">{DEVICE.setupIp}</b>.
              </p>
            </Section>

            <Section title="Arti status">
              <ul className="space-y-2">
                <li className="flex items-center gap-3">
                  <StatusBadge level="normal" /> Semua sensor dalam batas aman.
                </li>
                <li className="flex items-center gap-3">
                  <StatusBadge level="warning" /> Mulai keluar batas, perlu dicek.
                </li>
                <li className="flex items-center gap-3">
                  <StatusBadge level="alert" /> Perlu tindakan segera.
                </li>
                <li className="flex items-center gap-3">
                  <StatusBadge level="offline" /> Sensor tidak mengirim data.
                </li>
              </ul>
            </Section>

            <Section title="Kontrol terkunci">
              <p>
                Melihat data selalu bisa. Untuk menyalakan pompa, mengubah jadwal, atau pengaturan, tekan tombol{' '}
                <b className="text-foreground">kunci</b> lalu masukkan PIN. Kontrol terkunci lagi otomatis setelah 5 menit.
              </p>
            </Section>

            <Section title="Keadaan darurat">
              <p>
                Di tab <b className="text-foreground">Manual</b> tiap fitur ada tombol <b className="text-alert">STOP</b> untuk
                mematikan semua aktuator fitur itu.
              </p>
            </Section>

            <Section title="Tombol SETUP di alat">
              <p>
                <b className="text-foreground">Tahan 5 detik:</b> ganti router / setup ulang WiFi.
              </p>
              <p>
                <b className="text-foreground">Tahan 10 detik:</b> lupa PIN, buat PIN baru.
              </p>
            </Section>
          </div>
        </div>
      </div>
    </Portal>
  )
}
