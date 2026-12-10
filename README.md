# Bina Desa — Aplikasi IoT Aksara Desa TS 2026

Aplikasi web (mobile-first) untuk mengelola dan memantau perangkat IoT desa: bioflok, hidroponik, kualitas air, dan panel surya. Fiturnya meliputi data real-time, peringatan, otomatisasi, dan kontrol yang diamankan dengan PIN.

Kode ini diekspor dari desain **Figma Make "Bina Desa"**.

## Teknologi

- React 19 + TypeScript
- Vite 8
- Tailwind CSS v4 (`@tailwindcss/vite`)
- `qrcode-generator` untuk QR code saat onboarding

## Menjalankan

Butuh Node.js 22 dan pnpm 10 (lihat `.mise.toml`).

```bash
pnpm install
pnpm dev        # server pengembangan di http://localhost:8443
pnpm build      # build produksi ke folder dist/
pnpm preview    # menjalankan hasil build
```

## Struktur

- `src/App.tsx` — komponen utama dan navigasi antar layar
- `src/components/Onboarding.tsx` + `src/components/onboarding/` — alur setup alat (8 langkah, stiker panduan, QR)
- `src/components/Dashboard.tsx` — beranda dan pemantauan perangkat
- `src/components/FeatureDetail.tsx` — detail fitur dan otomatisasi
- `src/components/Notifications.tsx` — notifikasi dan peringatan
- `src/components/Settings.tsx` — pengaturan (ubah PIN, password WiFi alat)
- `src/components/PinInput.tsx`, `src/security.tsx` — PIN dan keamanan
- `src/data.ts` — data contoh perangkat
- `.figma/make/` — skrip bawaan Figma Make (tidak diperlukan untuk build lokal)
