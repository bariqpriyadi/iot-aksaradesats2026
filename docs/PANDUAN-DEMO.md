# Panduan Mencoba Demo IoT Bina Desa

Panduan ini untuk siapa saja yang ingin mencoba aplikasi **tanpa alat ESP32**, misalnya dosen pembimbing lapangan (DPL).

**Link demo:** https://bariqpriyadi.github.io/iot-aksaradesats2026/

Demo berjalan sepenuhnya di browser. Semua angka sensor, notifikasi, dan respons alat adalah **data simulasi**, ditandai dengan label biru **DEMO · DATA SIMULASI** di pojok kanan atas. Tidak ada alat sungguhan yang dikendalikan, jadi aman untuk dicoba apa saja.

Bisa dibuka di HP atau laptop. Tampilan HP adalah tampilan utama untuk petambak, sedangkan tampilan laptop lebih lebar dengan menu di kiri.

---

## Hal penting sebelum mulai

**1. PIN dibuat sendiri saat setup, bukan PIN bawaan.**
Di langkah 2 Anda diminta membuat PIN 4 angka. **PIN itulah yang dipakai** setiap kali membuka kontrol (pompa, mode, jadwal, pengaturan). Jadi **ingat PIN yang Anda buat**, misalnya `5831`.
- Boleh angka apa saja, kecuali yang mudah ditebak: `0000`, `1111` (angka sama semua), `1234`, `4321` (berurutan), `2468`, `1212`, `6969`, `2580`.
- Kalau PIN yang dimasukkan **salah**, muncul "PIN salah. Sisa N percobaan". Setelah **5 kali salah**, PIN dikunci sementara 1 menit, lalu 2 menit, 4 menit, dan seterusnya. Ini untuk menunjukkan fitur keamanan.

**2. Muat ulang halaman = mulai dari awal.**
Kalau halaman di-refresh, demo kembali ke langkah setup pertama dan PIN ikut terhapus. Ini berguna kalau lupa PIN atau ingin mengulang demo.

**3. Kotak putus-putus "SIMULASI PROTOTIPE" hanya ada di demo.**
Beberapa langkah setup bergantung pada alat sungguhan, misalnya menyambung ke WiFi atau mencari alat di jaringan. Di demo, hasilnya dipilih sendiri lewat tombol dalam kotak putus-putus. Pilih tombol pertama (**Berhasil** / **Alat ditemukan**) untuk alur normal, atau tombol lain untuk melihat bagaimana aplikasi menangani masalah.

---

## Bagian A · Setup awal (± 2 menit)

Bagian ini meniru saat petambak pertama kali memasang alat.

| | Langkah | Yang dilakukan |
|---|---|---|
| <img src="panduan-demo/01-mulai.webp" width="220"> | **1. Sambungkan HP ke WiFi alat** | Di alat asli, HP disambungkan ke hotspot alat. Di demo cukup tekan **Saya sudah tersambung**. |
| <img src="panduan-demo/02-pin-baru.webp" width="220"> | **2. Buat PIN** | Ketik 4 angka, misalnya `5831`, tekan **Lanjut**. Ketik angka yang sama lagi di layar "Ulangi PIN", lalu tekan **Simpan PIN**. **Ingat PIN ini.** |
| <img src="panduan-demo/03-pilih-wifi.webp" width="220"> | **3. Pilih cara alat dibuka sehari-hari** | Pilih **Lewat WiFi lokasi**, lalu ketuk salah satu WiFi, misalnya **Kolam-Rumah**. (Pilihan "Pakai WiFi alat saja" untuk lokasi tanpa router.) |
| <img src="panduan-demo/04-password-wifi.webp" width="220"> | **4. Isi password WiFi** | Muncul jendela seperti di HP. Ketik password apa saja (minimal 8 karakter), lalu tekan **Sambungkan**. |
| <img src="panduan-demo/05-simulasi-hasil.webp" width="220"> | **5. Menghubungkan** | Di kotak **Simulasi prototipe**, tekan **Berhasil**. Tombol lain (Password salah, Router jauh, Hanya 5 GHz, Waktu habis) menunjukkan pesan bantuan untuk tiap masalah. |
| | **6. Pindah jaringan** | Tekan **Sudah pindah ke Kolam-Rumah**, lalu di layar "Menunggu alat muncul…" tekan **Alat ditemukan**. |
| <img src="panduan-demo/06-nama-fitur.webp" width="220"> | **7. Beri nama & pilih fitur** | Nama dan fitur sudah terisi. Boleh diubah, lalu tekan **Simpan**. |
| <img src="panduan-demo/07-selesai.webp" width="220"> | **8. Selesai** | Tekan **Lihat Dashboard →**. |

---

## Bagian B · Memakai aplikasi

### Dashboard
<img src="panduan-demo/08-dashboard.webp" width="720">

- **Tren 24 jam:** grafik tiap fitur dengan area hijau sebagai batas aman. Grafik yang bermasalah diberi kotak kuning/merah dan label, misalnya **Di luar batas** (contoh: pH 6,4 di Air & pH).
- **Kartu fitur:** Bioflok, Air & pH, Hidroponik, Panel Surya, masing-masing dengan status **Normal / Perhatian / Bahaya / Offline**. Panel Surya sengaja dibuat **offline** untuk menunjukkan tampilan alat yang tidak terjangkau.
- Klik kartu untuk membuka detail fitur.

### Detail fitur dan PIN
Di halaman fitur ada 4 tab:
- **Monitoring** dan **Riwayat**: bebas dilihat tanpa PIN.
- **Manual** dan **Otomatisasi**: perlu PIN.

<img src="panduan-demo/09-pin-salah.webp" width="560">

Coba buka tab **Manual**:
1. Masukkan **PIN yang salah** dulu, misalnya `1357`. Muncul pesan *"PIN salah. Sisa 4 percobaan…"*.
2. Masukkan **PIN yang Anda buat di setup**. Kontrol terbuka.

<img src="panduan-demo/10-kontrol-manual.webp" width="560">

Setelah PIN benar:
- Muncul penanda **Kontrol terbuka · 4:59** di atas. Kontrol **terkunci otomatis setelah 5 menit**, atau bisa dikunci langsung dengan tombol **Kunci**.
- Tab **Manual**: nyalakan/matikan pompa dan valve. Tombol merah **STOP** mematikan semua aktuator fitur itu sekaligus.
- Tombol **Otomatis / Manual** di kanan atas mengubah mode alat.
- Tab **Otomatisasi**: profil pengaturan (tambah, ubah, hapus) dan kalender jadwal.

### Menu lain
| Menu | Isi |
|---|---|
| **Notifikasi** (ikon lonceng) | Peringatan diurutkan dari yang terbaru, dikelompokkan per hari, dengan jam kejadian. Klik untuk membuka fitur terkait. |
| **Pengaturan** (ikon roda gigi) | Ganti PIN, pengaturan WiFi, **Notifikasi HP lewat Telegram** (lihat Bagian C.3), daftar alat, dan versi aplikasi di paling bawah. |
| **Bantuan** (ikon ?) | Ringkasan cara memakai aplikasi, arti status, dan fungsi tombol SETUP di alat. |
| **Mode gelap** (ikon bulan) | Tampilan gelap untuk malam hari. |
| **Sidebar** (ikon panel, khusus laptop) | Memperlebar/memperkecil menu kiri. |

<img src="panduan-demo/11-bantuan.webp" width="560">

---

## Bagian C · Penjelasan fitur

### 1. Empat modul yang dipantau

| Modul | Yang dipantau | Yang bisa dikendalikan (perlu PIN) | Otomatisasi |
|---|---|---|---|
| **Bioflok** (fermentasi & dosis pakan) | Hari siklus fermentasi (mis. hari 2 dari 3), suhu & volume tabung, aerasi | Motor stepper keran dosis, solenoid valve 1–3 (jalur air, molase, probiotik) | Durasi buka valve, durasi dosis motor, jeda antar dosis |
| **Air & pH** (kualitas air kolam) | pH, TDS (zat terlarut), suhu air untuk Kolam 1 & 2 | Valve ganti air Kolam 1 & 2, pompa sirkulasi | Durasi buka valve, durasi pompa, target pH |
| **Hidroponik** (sirkulasi nutrisi) | Debit pompa, waktu aktif hari ini, jadwal nyala/mati berikutnya | Pompa nutrisi | Durasi pompa ON / OFF bergantian |
| **Panel Surya** (sumber daya) | Kapasitas aki, sumber daya aktif (aki/adaptor), tegangan | Sakelar sumber aki ↔ adaptor | Ambang aki untuk pindah otomatis ke adaptor |

Setiap modul punya 4 tab: **Monitoring** (data sekarang), **Manual** (kendali langsung), **Otomatisasi** (profil & jadwal), dan **Riwayat** (grafik dan log 24 jam).

### 2. Status dan peringatan
- **Status per modul:**
  - 🟢 **Normal** – semua sensor dalam batas aman;
  - 🟡 **Perhatian** – mulai keluar batas, perlu dicek;
  - 🔴 **Bahaya** – perlu tindakan segera;
  - ⚪ **Offline** – modul tidak mengirim data.
- **Tren 24 jam** di Dashboard: grafik tiap modul dengan pita hijau sebagai batas aman. Aplikasi memberi tanda otomatis:
  - **Mendekati batas** – masih aman, tapi kalau tren berlanjut akan keluar batas dalam ±12 jam (peringatan dini);
  - **Di luar batas** – nilai sekarang sudah keluar batas aman;
  - **Bahaya** – sudah jauh di luar batas.

  Bagian garis yang keluar batas berubah warna, jadi terlihat sejak kapan masalah dimulai.
- **Notifikasi**: daftar kejadian penting (pH turun, TDS naik cepat, alat offline, valve lambat), urut dari yang terbaru dengan jam kejadian.

### 3. Notifikasi ke HP lewat Telegram

<img src="panduan-demo/12-telegram.webp" width="560">

Alat ESP32 bisa **mengirim peringatan langsung ke Telegram** lewat internet router di lokasi. Pesan sampai ke HP di mana pun, tanpa server tambahan dan tanpa biaya.

**Cara kerja di alat asli:**
1. Pengelola membuat bot di Telegram lewat **@BotFather** (± 5 menit). Bot dimasukkan ke grup, misalnya "Pengurus Tambak", supaya semua anggota menerima pesan yang sama.
2. Token bot dan chat ID diisi di **Pengaturan → Notifikasi HP**, lalu tekan **Kirim uji**.
3. Alat mengirim pesan saat **status berubah**, misalnya Normal → Perhatian. Contoh pesannya:
   > ⚠️ **Perhatian · Kolam Bioflok A**
   > pH Kolam 1 turun ke 6,4 (aman 6,5–8,5)
   > 10.24 · http://bioflok.local

**Supaya tidak jadi spam:**
- Pesan hanya dikirim saat status berubah, bukan setiap kali sensor dibaca.
- **Pengingat** bisa diatur kalau masalah belum selesai (tiap 30 menit, 1 jam, atau 3 jam).
- Ada pesan **"sudah normal kembali"** saat kondisi pulih.
- **Jam tenang**, misalnya 21.00–05.00: hanya pesan **Bahaya** yang tetap dikirim.

**Keamanan:**
- Token bot disimpan di alat dan tidak pernah ditampilkan lagi.
- Semua perubahan pengaturan memerlukan PIN.

<img src="panduan-demo/13-telegram-aktif.webp" width="560">

**Di demo:** pengaturan bisa diisi dan **Kirim uji** bisa ditekan. Untuk mencoba, isi token contoh `123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw0` dan chat ID `-1001234567890`. Tapi **tidak ada pesan yang benar-benar terkirim**, karena pengiriman dilakukan oleh alat ESP32 dan bagian firmware-nya sedang dikerjakan.

### 4. Keamanan dengan PIN
- **Melihat data selalu bebas.** Mengubah apa pun (pompa, mode, jadwal, WiFi, notifikasi) memerlukan PIN 4 angka.
- **PIN diperiksa oleh alat**, bukan oleh HP, jadi tidak bisa diakali dari browser.
- **Setelah 5 kali salah, PIN dikunci sementara**, dan waktunya makin lama tiap kali terkunci lagi.
- **Kontrol terkunci lagi otomatis setelah 5 menit.**
- **Lupa PIN:** tahan tombol **SETUP** di alat 10 detik. Ini harus dilakukan di lokasi, sehingga tidak bisa dari jauh.

### 5. Mode Otomatis dan Manual
- **Satu saklar** di kanan atas tiap modul.
- **Otomatis:** alat menjalankan profil, jadwal, dan ambang batas sendiri.
- **Manual:** otomatisasi dijeda dan aktuator dikendalikan langsung dari tab Manual.
- **Tombol STOP darurat** mematikan semua aktuator modul itu sekaligus.

### 6. Profil dan jadwal
- **Profil pengaturan**: simpan beberapa preset parameter, misalnya "Standar" dan "Musim hujan". Profil bisa diterapkan, diubah, atau dihapus (dengan konfirmasi).
- **Kalender jadwal**: tentukan profil mana yang aktif di jam berapa, misalnya 06.00–09.00 Profil Standar.
- *Catatan: profil dan jadwal saat ini masih tersimpan di browser dan belum dikirim ke alat. Ini tahap pengembangan berikutnya.*

### 7. Jaringan: dua jalan masuk
- **Lewat WiFi lokasi (router):** HP dan alat tersambung ke WiFi yang sama, lalu aplikasi dibuka di `bioflok.local`.
- **Lewat WiFi alat (hotspot):** selalu menyala sebagai cadangan. Kalau router mati, aplikasi menampilkan pemberitahuan dan HP bisa disambungkan ke hotspot alat (`192.168.4.1`).
- **Aplikasi berjalan di dalam ESP32** (± 320 KB), jadi bisa dibuka tanpa internet. Internet hanya dibutuhkan untuk notifikasi Telegram.

### 8. Kemudahan lain
- **Bantuan** (ikon ?): ringkasan cara pakai dan arti status.
- **Mode gelap** untuk malam hari, dan **sidebar** yang bisa diperlebar/diperkecil di laptop.
- **Setup awal dipandu langkah demi langkah**, termasuk pesan bantuan kalau password WiFi salah, router terlalu jauh, atau router hanya 5 GHz.

---

## Skenario singkat untuk presentasi (± 5 menit)

1. Buka link demo, jalankan **setup** (Bagian A). Tunjukkan bahwa PIN dibuat sendiri dan WiFi dipilih seperti di HP.
2. Di **Dashboard**, tunjukkan **Tren 24 jam** dan tanda **Di luar batas** pada pH.
3. Buka **Air & pH → Manual**. Masukkan **PIN salah** untuk menunjukkan keamanan, lalu **PIN benar**.
4. Nyalakan/matikan **Pompa sirkulasi**, lalu tunjukkan tombol **STOP** darurat.
5. Buka **Notifikasi**, lalu **Pengaturan → Notifikasi HP**. Isi token & chat ID contoh dari Bagian C.3 dan tekan **Kirim uji**, sambil menjelaskan bahwa di alat asli pesannya masuk ke Telegram.
6. Refresh halaman untuk mengulang dari awal.

## Yang berbeda dengan alat asli

| Demo | Alat asli (ESP32) |
|---|---|
| Data sensor simulasi, nilainya berubah sedikit-sedikit | Data dari sensor sungguhan, diperbarui tiap 3 detik |
| Hasil koneksi WiFi dipilih lewat tombol simulasi | Alat benar-benar menyambung ke router |
| Refresh = semua kembali ke awal | Pengaturan dan PIN tersimpan di alat |
| Pesan Telegram tidak terkirim | Pesan dikirim ke HP lewat bot Telegram |
| Dibuka lewat internet (github.io) | Dibuka lewat WiFi lokasi di `bioflok.local`, atau `192.168.4.1` lewat hotspot alat |
