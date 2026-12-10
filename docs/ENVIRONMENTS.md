# Lingkungan: Development, Staging, Demo, Production

Satu kode, empat tempat jalan. Perbedaannya hanya **dari mana data diambil** (`VITE_DATA_SOURCE`) dan **label lingkungannya** (`VITE_APP_ENV`). Pengaturannya ada di file `.env.<mode>`.

| Lingkungan | Perintah build | Folder hasil | Data | Lokasi | Lencana |
|---|---|---|---|---|---|
| Development | `pnpm dev` | (server dev) | simulasi di browser | laptop | `DEV · simulasi` |
| Development + alat | `pnpm dev:esp` | (server dev) | HTTP `/api` → mock server / ESP asli | laptop | `DEV · alat` |
| Staging | `pnpm build:staging` | `dist-staging/` | simulasi | `staging.<domain>` | `STAGING · simulasi` |
| Demo | `pnpm build:demo` | `dist-demo/` | simulasi | `demo.<domain>` | `DEMO · data simulasi` |
| Production | `pnpm build:device` | `firmware-data/` | ESP32 (same origin) | **di dalam ESP32** | (tidak ada) |

## Kenapa production tidak di domain internet

Aplikasi ini mengendalikan alat lewat jaringan lokal:
- `http://192.168.4.1` saat lewat hotspot alat
- `http://bioflok.local` saat lewat router rumah

Ada dua alasan halaman di domain publik tidak bisa bicara dengan alat:
1. **Blokir browser.** Halaman `https://…` dilarang browser memanggil `http://192.168.x.x` (mixed content dan Private Network Access).
2. **Tidak ada internet saat setup.** Saat setup, HP tersambung ke WiFi alat yang tidak punya internet, jadi domain publik tidak bisa dibuka sama sekali.

Maka build production **disimpan di flash ESP32** dan dilayani oleh ESP itu sendiri. Ukurannya sekitar 190 KB setelah gzip, jadi muat di partisi LittleFS (≥ 1 MB). Domain publik hanya untuk **demo** dan **staging** yang memakai data simulasi.

> **Kalau nanti butuh pantau dari luar rumah** (lewat data seluler), perlu server cloud, misalnya ESP mengirim data lewat MQTT. Saat itu tambahkan `VITE_DATA_SOURCE=cloud` beserta transport-nya di `src/api/client.ts`, dan staging/production cloud akan punya domain masing-masing.

## Alur kerja sehari-hari

**1. Kerjakan UI tanpa alat:**
```bash
pnpm dev
```

**2. Uji lewat HTTP seperti ke alat sungguhan (tanpa hardware).** Jalankan di dua terminal:
```bash
pnpm mock:esp            # terminal 1 · mock ESP di :8787 (tambah --fresh untuk unit baru / mode setup)
```
```bash
pnpm dev:esp             # terminal 2 · Vite meneruskan /api ke :8787
```

**3. Uji ke ESP32 asli.** Laptop harus satu jaringan dengan alat:
```bash
DEVICE_URL=http://bioflok.local pnpm dev:esp
```
Di PowerShell:
```powershell
$env:DEVICE_URL="http://bioflok.local"; pnpm dev:esp
```

**4. Coba build alat persis seperti di ESP:**
```bash
pnpm build:device && pnpm preview:device   # http://localhost:8787
```

**5. Masukkan ke firmware:** salin isi `firmware-data/` ke folder `data/` proyek firmware (PlatformIO: `pio run -t uploadfs`).

## Preview publik yang sudah aktif: GitHub Pages

Workflow `.github/workflows/pages.yml` mem-build dan menerbitkan dua alamat setiap kali ada push ke `main` atau `claude/vigilant-faraday-uv6qcf`:

- **Demo:** https://bariqpriyadi.github.io/iot-aksaradesats2026/
- **Staging:** https://bariqpriyadi.github.io/iot-aksaradesats2026/staging/

Sebelumnya perlu satu kali pengaturan: **Settings → Pages → Build and deployment → Source: GitHub Actions**. Setelah itu, jalankan ulang workflow *Deploy preview* di tab Actions.

Karena situs ada di subfolder, build-nya memakai `BASE_PATH=/iot-aksaradesats2026/`. Di hosting dengan domain sendiri, `BASE_PATH` tidak perlu diisi.

## Hosting demo dan staging dengan domain sendiri

**Vercel:** `vercel.json` sudah disiapkan, jadi tinggal *Add New → Project → Import* repo ini dan Vercel otomatis membangun versi demo. Untuk staging, buat project kedua dari repo yang sama dengan Build Command `pnpm build:staging` dan Output Directory `dist-staging`.


Hasil build demo dan staging berupa file statis, jadi bisa dihosting di Cloudflare Pages, Netlify, Vercel, atau GitHub Pages. Saran pembagian branch:

| Branch | Domain | Build command | Output |
|---|---|---|---|
| `main` | `demo.<domain>` | `pnpm build:demo` | `dist-demo` |
| `staging` | `staging.<domain>` | `pnpm build:staging` | `dist-staging` |
| branch lain / PR | preview otomatis dari hosting | `pnpm build:staging` | `dist-staging` |

Setelan yang sama di semua hosting:
- **Install command:** `pnpm install --frozen-lockfile`
- **Node:** 22
- **Aplikasi satu halaman:** belum ada routing URL, jadi tidak perlu aturan rewrite.

**Domain yang disarankan:**
- `demo.<domain>`: tautan untuk juri, mitra, atau calon pengguna.
- `staging.<domain>`: review tim sebelum versi baru di-flash ke alat.

## CI

`.github/workflows/ci.yml` berjalan di setiap push dan PR. Isinya:
1. Type-check.
2. Build semua mode.
3. Menyimpan `firmware-data/`, `dist-demo/`, dan `dist-staging/` sebagai artifact.

Artifact `firmware-data` adalah paket siap-flash untuk versi itu.
