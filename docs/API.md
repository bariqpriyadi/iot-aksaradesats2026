# Kontrak API Alat Bina Desa (v1)

Dokumen ini adalah **kesepakatan antara aplikasi web dan firmware ESP32**. Ada tiga pihak yang wajib menjawab persis seperti di sini:

| Pihak | Lokasi kode | Dipakai di |
|---|---|---|
| Firmware ESP32 | repo firmware (belum ada) | production, di dalam alat |
| Simulator | `src/api/simulator.ts` | build demo, staging, dan `pnpm dev` |
| Mock server | `mock-server/server.ts` (memakai simulator yang sama) | `pnpm dev:esp`, `pnpm preview:device` |

Tipe TypeScript resmi ada di `src/api/types.ts`. Kalau kontrak berubah, ubah ketiganya bersamaan, lalu naikkan `apiVersion`.

## Aturan umum

- **Alamat:** semua endpoint di bawah `/api`, dilayani dari origin yang sama dengan halaman web (`http://192.168.4.1` lewat hotspot alat, atau `http://bioflok.local` / IP router). Tidak perlu CORS di production.
- **Format:** body request dan response berupa JSON (`Content-Type: application/json`), UTF-8.
- **Error:** status HTTP non-2xx dengan body `{ "error": "kode_singkat", "message": "Teks untuk pengguna (Bahasa Indonesia)" }`. Field `message` boleh tidak ada.
- **Cache:** response `/api/*` wajib `Cache-Control: no-store`.
- **Waktu:** format ISO 8601 (`2026-12-10T10:24:00+07:00`), kecuali log yang cukup ditulis `HH:MM`.
- **Ukuran body request** maksimal 16 KB.

## Keamanan (PIN dan sesi)

- **Melihat bebas:** semua `GET` (monitoring, riwayat, info) boleh tanpa PIN.
- **Mengubah butuh token:** semua `POST`/`PUT` yang mengubah alat wajib header `Authorization: Bearer <token>`. Token didapat dari `POST /api/auth/unlock`.
- **Masa sesi:** token berlaku **5 menit**, dan setiap perintah yang sah memperpanjangnya 5 menit lagi.
- **Lockout dihitung di alat, bukan di browser:** 5 kali salah PIN, alat menolak selama 1 menit, lalu 2, 4, 8 menit, dan seterusnya (berlipat dua). Hitungan direset setelah PIN benar.
- **Tanpa token atau token kedaluwarsa:** jawab `401 { "error": "locked" }`.
- **PIN bawaan pabrik:** `2468` (hanya untuk simulasi; unit asli sebaiknya punya PIN acak yang tercetak di stiker).

## Endpoint

### `GET /api/info`
Identitas unit. Dipanggil sekali saat aplikasi dibuka.
```json
{
  "apiVersion": 1,
  "deviceId": "bioflok-a3f7",
  "name": "Kolam Bioflok A",
  "firmware": "1.0.0",
  "setupMode": false,
  "hotspot": "Bioflok-A3F",
  "host": "bioflok.local",
  "defaultPin": true
}
```
`setupMode: true` membuat aplikasi menampilkan onboarding.

### `GET /api/status`
Semua data untuk dashboard. **Dipanggil setiap 3 detik**, jadi harus ringan (target < 4 KB).
```json
{
  "apiVersion": 1,
  "time": "2026-12-10T10:26:00+07:00",
  "features": [
    {
      "id": "air",
      "online": true,
      "level": "warning",
      "mode": "otomatis",
      "stopped": false,
      "keyStat": { "value": "6.4", "unit": "pH", "label": "Kolam 1" },
      "readings": { "ph1": 6.42, "tds1": 600, "ph2": 7.2, "tds2": 540, "suhu": 28.3, "flow": 12.1 },
      "actuators": [false, false, true]
    }
  ],
  "alerts": [
    {
      "id": "a1",
      "feature": "air",
      "level": "warning",
      "title": "pH Kolam 1 mendekati batas bawah",
      "detail": "Terbaca 6.4 pH — ambang aman 6.5–8.0.",
      "time": "10:24 · Hari ini",
      "at": "2026-12-10T10:24:00+07:00"
    }
  ]
}
```
- **`alerts[].at`** (opsional, sejak app 0.11.0): waktu kejadian dalam ISO 8601 dengan zona waktu. Aplikasi mengurutkan notifikasi dari yang terbaru dan menampilkan jamnya dari field ini. Kalau kosong, aplikasi memakai teks `time` apa adanya.
- **`id`:** `bioflok` | `air` | `hidroponik` | `surya`.
- **`level`:** `normal` | `warning` | `alert` | `offline`.
- **`mode`:** `otomatis` | `manual`.
- **`actuators`:** nilai nyala/mati, urutannya sama dengan `ACTUATORS` di `src/data.ts`:
  - **bioflok:** motor stepper, solenoid 1, solenoid 2, solenoid 3
  - **air:** valve kolam 1, valve kolam 2, pompa sirkulasi
  - **hidroponik:** pompa nutrisi
  - **surya:** sakelar sumber
- **`readings`:** kunci yang dipakai UI saat ini:

| Fitur | Kunci |
|---|---|
| `air` | `ph1`, `tds1`, `ph2`, `tds2`, `suhu` (°C), `flow` (L/menit) |
| `bioflok` | `cycleDay`, `cycleDays`, `tankTemp` (°C), `volume`, `volumeMax` (L) |
| `hidroponik` | `flow` (L/menit), `onMinutesToday`, `nextSwitchSec` |
| `surya` | `battery` (%) |

### `GET /api/features/:id`
Satu `FeatureStatus` (bentuknya sama dengan satu isi `features` di atas).

### `GET /api/features/:id/history`
Riwayat 24 jam.
```json
{
  "series": [7.1, 7.0, 6.9, 6.8, 6.7, 6.6, 6.5, 6.4, 6.4],
  "unit": "pH",
  "logs": [{ "time": "10:24", "msg": "pH turun ke 6.4", "level": "warning" }]
}
```
`series` dan `logs` kosong berarti belum ada riwayat (UI menampilkan "Belum ada riwayat").

### `POST /api/auth/unlock`
Request `{ "pin": "2468" }`. Jawabannya:

| Status | Arti | Body |
|---|---|---|
| `200` | PIN benar | `{ "ok": true, "token": "…", "expiresIn": 300 }` |
| `401` | PIN salah | `{ "ok": false, "attemptsLeft": 4, "retryAfter": 0 }` |
| `429` | Sedang diblokir | `{ "ok": false, "attemptsLeft": 0, "retryAfter": 60 }` (detik) |

### `POST /api/auth/lock` 🔒
Mengakhiri sesi token ini. Jawab `200 { "ok": true }`.

### `POST /api/auth/pin` 🔒
Request `{ "pin": "5831" }`. PIN harus 4 angka dan tidak lemah (bukan `1111`, `1234`, `9876`, dan sejenisnya). Setelah berhasil, **semua sesi diputus**.
- `400 invalid_pin`: format PIN salah.
- `400 weak_pin`: PIN terlalu mudah ditebak.

### `POST /api/features/:id/mode` 🔒
Request `{ "mode": "manual" }`. Jawabannya `FeatureStatus` terbaru.

### `POST /api/features/:id/actuators/:index` 🔒
Request `{ "on": true }`. Jawabannya `FeatureStatus` terbaru.
- `404`: index tidak ada.
- `409 stopped`: tombol darurat sedang aktif.
- `503 offline`: modul fitur tidak terjangkau.

### `POST /api/features/:id/stop` 🔒
Request `{ "stopped": true }` untuk tombol darurat (semua aktuator fitur itu langsung mati), atau `{ "stopped": false }` untuk reset. Jawabannya `FeatureStatus` terbaru.

### `GET /api/network`
```json
{ "mode": "router", "ssid": "Kolam-Rumah", "apOn": true, "apPassIsDefault": true }
```
Password tidak pernah dikirim balik.

### `PUT /api/network` 🔒
Request `{ "apOn": false }` dan/atau `{ "apPass": "minimal8karakter" }`.
- `409 ap_required`: hotspot tidak boleh dimatikan saat `mode` = `ap`.
- `400 invalid_password`: password kurang dari 8 karakter.

### `GET /api/notify`
Pengaturan notifikasi HP lewat bot Telegram (sejak app 0.12.0). Token bot **tidak pernah** dikirim balik, hanya `hasToken`.
```json
{
  "enabled": true,
  "hasToken": true,
  "chatId": "-1001234567890",
  "levels": { "warning": true, "alert": true },
  "recovery": true,
  "reminderMinutes": 60,
  "quiet": { "enabled": true, "start": "21:00", "end": "05:00" }
}
```
- **`chatId`:** ID chat Telegram tujuan. Untuk orang berupa angka positif, untuk grup berupa angka negatif (sering diawali `-100`).
- **`levels`:** level yang dikirim. `warning` = Perhatian, `alert` = Bahaya.
- **`recovery`:** kirim juga pesan "sudah normal kembali".
- **`reminderMinutes`:** ulangi pesan kalau masalah belum selesai setiap N menit. `0` = tidak diulang.
- **`quiet`:** selama jam tenang hanya level Bahaya yang dikirim. Jam memakai waktu lokal alat, dan rentangnya boleh melewati tengah malam.

### `PUT /api/notify` 🔒
Body boleh sebagian dari field di atas, ditambah `botToken`:
- `"botToken": "123456789:AA…"` menyimpan token baru;
- `"botToken": ""` menghapus token;
- `botToken` tidak dikirim = token lama dipertahankan.

Jawabannya `GET /api/notify` yang baru. Kesalahan yang mungkin:
- `400 invalid_token`: format token bukan `<angka>:<30–50 karakter>`.
- `400 invalid_chat`: chat ID bukan angka.
- `400 invalid_time`: jam tenang bukan `HH:MM`.
- `400 invalid_reminder`: di luar 0–1440.
- `409 not_configured`: `enabled: true` tapi token atau chat ID masih kosong.

### `POST /api/notify/test` 🔒
Mengirim pesan uji ke Telegram saat itu juga.
- `200 { "ok": true }`: terkirim.
- `409 not_configured`: token atau chat ID belum diisi.
- `502 { "ok": false, "error": "telegram_error", "message": "chat not found" }`: Telegram menolak. `message` diteruskan dari field `description` jawaban Telegram.
- `502 { "ok": false, "error": "no_internet", "message": "…" }`: alat tidak bisa menghubungi `api.telegram.org`.

### Endpoint setup (hanya saat `setupMode: true`, tanpa token)
Di luar mode setup, endpoint ini dijawab `403 not_in_setup`. Mode setup hanya terbuka 10 menit setelah tombol SETUP ditahan.
- **`GET /api/setup/scan`:** mengembalikan `{ "networks": [{ "ssid": "Kolam-Rumah", "rssi": -48, "secure": true }] }`.
- **`POST /api/setup/complete`:** request `{ "pin": "5831", "mode": "router", "ssid": "Kolam-Rumah", "pass": "…", "name": "Kolam Bioflok A" }`. Alat menyimpan konfigurasi, menyambung ke router, dan keluar dari mode setup.

### Khusus simulator
`POST /api/sim/reset` mengembalikan simulator ke kondisi pabrik. **Jangan dibuat di firmware.**

## Catatan untuk firmware

- **Melayani halaman:** halaman web dilayani dari LittleFS (`pnpm build:device` → folder `firmware-data/`). File teks sudah di-gzip, jadi web server cukup mengirim `nama.gz` dengan `Content-Encoding: gzip`. File di `assets/` boleh di-cache selamanya karena nama filenya mengandung hash.
- **Halaman lain:** semua path selain `/api/*` dan file statis dijawab dengan `index.html`.
- **Rekomendasi pustaka:** `ESPAsyncWebServer` + `ArduinoJson`. mDNS diberi nama `bioflok`.

## Notifikasi Telegram (firmware)

- **Cara kirim:** `POST https://api.telegram.org/bot<token>/sendMessage` dengan JSON `{ "chat_id": "<chatId>", "text": "…", "parse_mode": "HTML" }`. Pakai `WiFiClientSecure` (boleh `setInsecure()` atau sertakan sertifikat root Telegram).
- **Kapan kirim:**
  - saat level fitur **berubah**, bukan setiap kali sensor dibaca;
  - pengingat setiap `reminderMinutes` selama masalah belum selesai;
  - pesan pulih kalau `recovery` aktif.
- **Jam tenang:** di dalam rentang `quiet`, hanya `alert` (Bahaya) yang dikirim.
- **Gagal kirim:** simpan di antrean kecil (misalnya 10 pesan terakhir) dan coba lagi tiap menit. Jangan memblokir loop kontrol aktuator.
- **Hanya mode router:** di mode `ap` (tanpa router) tidak ada internet, jadi lewati pengiriman.
- **Contoh teks:**
  ```
  ⚠️ <b>Perhatian · Kolam Bioflok A</b>
  pH Kolam 1 turun ke 6,4 (aman 6,5–8,5)
  10.24 · http://bioflok.local
  ```
- **Simpan token** di NVS (`Preferences`). Jangan pernah mengirimnya lewat API atau log serial.
