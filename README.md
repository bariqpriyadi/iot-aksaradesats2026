# Bina Desa — Aplikasi IoT Aksara Desa TS 2026

Aplikasi web (mobile-first) untuk mengelola dan memantau perangkat IoT desa: bioflok, hidroponik, kualitas air, dan panel surya. Fiturnya meliputi data real-time, peringatan, otomatisasi, dan kontrol yang diamankan dengan PIN.

Desain awalnya dari **Figma Make "Bina Desa"**. Aplikasi ini berjalan **di dalam ESP32** dan dibuka lewat `http://192.168.4.1` (hotspot alat) atau `http://bioflok.local` (router). Versi demo dan staging memakai data simulasi, jadi tampilannya bisa dilihat tanpa alat.

## Preview online (data simulasi)

- **Demo:** https://bariqpriyadi.github.io/iot-aksaradesats2026/
- **Staging:** https://bariqpriyadi.github.io/iot-aksaradesats2026/staging/

## Menjalankan

Butuh Node.js 22.18+ dan pnpm 10.

```bash
pnpm install
pnpm dev          # http://localhost:8443 · data simulasi, tanpa alat
```

| Perintah | Kegunaan |
|---|---|
| `pnpm dev` | Pengembangan UI dengan data simulasi |
| `pnpm mock:esp` | ESP32 palsu di `:8787` yang menjawab API asli (`--fresh` = unit baru) |
| `pnpm dev:esp` | Pengembangan dengan data lewat HTTP (ke mock ESP, atau ESP asli lewat `DEVICE_URL`) |
| `pnpm build:demo` | Build demo publik → `dist-demo/` |
| `pnpm build:staging` | Build staging → `dist-staging/` |
| `pnpm build:device` | Build production untuk flash ESP32 → `firmware-data/` (sudah di-gzip) |
| `pnpm preview:device` | Menjalankan `firmware-data/` lewat mock ESP, persis seperti di alat |
| `pnpm typecheck` | Pemeriksaan TypeScript |

PIN bawaan untuk simulasi: **2468**.

## Versi

Setiap commit adalah satu versi (SemVer): nomornya ada di `package.json`, catatannya di [`CHANGELOG.md`](CHANGELOG.md), dan tag git-nya `vX.Y.Z`. Versi yang sedang berjalan tampil di bawah halaman Pengaturan.

## Dokumentasi

- [`docs/ENVIRONMENTS.md`](docs/ENVIRONMENTS.md): development, staging, demo, production, dan cara hosting.
- [`docs/API.md`](docs/API.md): kontrak API antara aplikasi dan firmware ESP32.

## Struktur

- `src/config.ts`: lingkungan aktif (`VITE_APP_ENV`, `VITE_DATA_SOURCE`) dari file `.env.<mode>`
- `src/api/`: lapisan data
  - `types.ts`: tipe kontrak API
  - `client.ts`: klien API dengan dua transport, simulasi atau HTTP ke alat
  - `simulator.ts`: alat tiruan yang menjawab kontrak API (dipakai browser dan mock server)
  - `DeviceProvider.tsx`: polling status alat dan status koneksi
- `mock-server/server.ts`: ESP32 palsu lewat HTTP, tanpa dependensi
- `scripts/pack-device.mjs`: mengemas build untuk LittleFS ESP32
- `src/App.tsx`: komponen utama dan navigasi antar layar
- `src/components/Onboarding.tsx` + `src/components/onboarding/`: alur setup alat (8 langkah, stiker panduan, QR)
- `src/components/Dashboard.tsx`, `FeatureDetail.tsx`, `Notifications.tsx`, `Settings.tsx`: layar utama
- `src/security.tsx`: kunci PIN (PIN diperiksa oleh alat)
- `src/data.ts`: metadata fitur, nama aktuator, data awal simulasi
- `.figma/make/`: skrip bawaan Figma Make
- `src/assets/footer-logos/`: logo di footer halaman setup. Untuk menambah logo, taruh file gambar (PNG/WebP transparan, tinggi sekitar 160 px) di folder ini dan beri nomor depan untuk urutan, misalnya `08-nama-logo.webp`. Logo Bina Desa (lambang + tulisan) selalu tampil paling kanan, didahului KM ITERA (`99-`). Logo otomatis muncul tanpa perlu mengubah kode.

## Status

**Sudah tersambung ke lapisan data** (berfungsi di simulasi maupun ke alat sungguhan):
- dashboard, notifikasi, dan nilai sensor di tab Monitoring;
- kontrol aktuator dan tombol darurat;
- mode otomatis/manual;
- riwayat;
- PIN dan ganti PIN;
- pengaturan hotspot;
- banner saat alat tidak terjangkau.

**Masih simulasi di UI:**
- langkah scan dan sambung WiFi di onboarding (endpoint `/api/setup/*` sudah ada di kontrak);
- profil dan jadwal otomatisasi (belum ada di kontrak).
