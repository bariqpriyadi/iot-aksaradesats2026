# Changelog

Semua perubahan penting dicatat di sini. Format mengikuti [Keep a Changelog](https://keepachangelog.com/id/1.1.0/), dan nomor versi mengikuti [Semantic Versioning](https://semver.org/lang/id/):

- **MAJOR (1.0.0):** perubahan besar yang tidak kompatibel, misalnya kontrak API alat berubah.
- **MINOR (0.x.0):** fitur atau layar baru.
- **PATCH (0.0.x):** perbaikan bug, teks, atau tampilan kecil.

Setiap versi punya tag git `vX.Y.Z` pada commit-nya. Tag v0.1.0 sampai v0.5.3 diberikan belakangan ke commit lama, jadi field `version` di `package.json` pada commit-commit itu belum sama dengan tag-nya.

## [0.12.3] - 2026-12-12
### Ditambahkan
- Panduan demo (`docs/PANDUAN-DEMO.md`) mendapat **Bagian C · Penjelasan fitur**:
  - empat modul (yang dipantau, dikendalikan, dan diotomatisasi);
  - status dan peringatan tren;
  - notifikasi Telegram (cara kerja, contoh pesan, anti-spam, keamanan, dan cara mencobanya di demo);
  - keamanan PIN;
  - mode Otomatis/Manual dan tombol STOP;
  - profil dan jadwal;
  - dua jalan masuk jaringan;
  - kemudahan lain.
- Dua tangkapan layar pengaturan Telegram.

### Diperbaiki
- Di demo, tombol **Kirim uji** Telegram kini menampilkan "Simulasi berhasil. Di alat asli, pesan uji akan masuk ke Telegram di HP." Sebelumnya tertulis "Pesan uji terkirim. Cek Telegram di HP", padahal demo tidak mengirim apa pun.

## [0.12.2] - 2026-12-11
### Ditambahkan
- `docs/PANDUAN-DEMO.md`: panduan mencoba demo langkah demi langkah dengan tangkapan layar. Isinya:
  - cara kerja PIN (dibuat sendiri saat setup, aturan PIN lemah, penguncian setelah 5 kali salah);
  - arti tombol simulasi;
  - setup awal;
  - pemakaian dashboard dan kontrol;
  - skenario presentasi 5 menit;
  - perbedaan demo dengan alat asli.
- Tautan ke panduan di README.

## [0.12.1] - 2026-12-11
### Dihapus
- Label "Global" dan teks "Melihat halaman ini bebas, tetapi setiap perubahan memerlukan PIN." di atas judul Pengaturan.

## [0.12.0] - 2026-12-11
### Ditambahkan
- **Pengaturan → Notifikasi HP:** peringatan dikirim ke Telegram oleh alat sendiri, tanpa server tambahan.
  - Saklar nyala/mati dan ringkasan status (level yang dikirim, chat tujuan).
  - Jendela pengaturan berisi:
    - panduan membuat bot lewat @BotFather;
    - token bot (disimpan di alat, tidak pernah ditampilkan lagi; bisa diganti atau dihapus);
    - chat ID dengan tautan "Cek chat ID";
    - level yang dikirim (Bahaya / Perhatian);
    - pesan "sudah normal kembali";
    - pengingat (tidak diulang / 30 menit / 1 jam / 3 jam);
    - jam tenang (hanya Bahaya yang dikirim).
  - Tombol **Kirim uji** untuk memastikan bot bisa mengirim.
  - Semua perubahan memerlukan PIN.
- API baru (tambahan, tidak merusak): `GET /api/notify`, `PUT /api/notify` 🔒, `POST /api/notify/test` 🔒, beserta panduan firmware untuk mengirim pesan Telegram dan aturan anti-spam di `docs/API.md`.
- Simulator dan mock server mendukung endpoint tersebut (memvalidasi dan menyimpan, tetapi tidak benar-benar mengirim).

## [0.11.0] - 2026-12-11
### Ditambahkan
- Field opsional `alerts[].at` (ISO 8601) di `GET /api/status` untuk waktu kejadian notifikasi. Firmware lama yang belum mengirimnya tetap didukung, karena aplikasi membaca teks `time`. Lihat `docs/API.md`.

### Diubah
- Halaman Notifikasi diurutkan dari yang terbaru dan dikelompokkan per hari ("Hari ini", "Kemarin", lalu tanggal).
- Setiap banner notifikasi menampilkan jam kejadian (misalnya 10.24) di pojok kanan atas.

### Dihapus
- Label "Global" dan teks "Urutan kronologis. Ketuk untuk membuka fitur terkait pada tab Monitoring." di atas judul Notifikasi.

## [0.10.0] - 2026-12-11
### Ditambahkan
- Tanda peringatan di grafik **Tren 24 jam**, dengan tiga tingkat:
  - **Mendekati batas:** masih aman, tapi kalau tren 9 jam terakhir berlanjut, nilainya keluar batas dalam 12 jam (atau sudah sangat dekat batas dan terus bergerak ke arah sana).
  - **Di luar batas** atau **Perhatian:** nilai sekarang di luar batas aman, atau alat melaporkan status Perhatian.
  - **Bahaya:** jauh di luar batas (lebih dari 25% lebar batas aman), atau alat melaporkan Bahaya.
- Grafik yang bermasalah diberi kotak berwarna, badge berikon di samping angka, keterangan singkat di bawah grafik, panah tren berwarna kalau bergerak ke arah buruk, dan bagian garis yang keluar batas aman berwarna kuning/merah.
- Ringkasan "N tren perlu perhatian" di samping judul tile.

## [0.9.2] - 2026-12-11
### Dihapus
- Toggle "Mode otomatis" di tab Otomatisasi. Toggle itu hanya tersimpan di halaman dan tidak dikirim ke alat, sehingga bisa berbeda dengan tombol Otomatis / Manual di kanan atas.

### Diubah
- Tab Otomatisasi kini mengikuti mode alat dari tombol Otomatis / Manual di kanan atas. Saat mode Manual, profil dan jadwal ditampilkan abu-abu dengan pemberitahuan "Mode manual aktif" dan tombol **Ubah ke Otomatis**.

## [0.9.1] - 2026-12-11
### Diubah
- Tombol **Hapus** di kartu Profil pengaturan sekarang berupa tombol merah dengan ikon tempat sampah. Sebelumnya hanya teks abu-abu kecil yang tidak terlihat seperti tombol.
- Menghapus profil kini meminta konfirmasi dulu. Kalau profil yang dihapus sedang aktif, dialog menyebutkan profil mana yang akan menjadi aktif.
- Saat hanya tersisa satu profil, tombol Hapus tetap tampil tapi nonaktif, dengan keterangan "Minimal harus ada satu profil".

### Diperbaiki
- Perpindahan profil aktif setelah penghapusan tidak lagi dipanggil dari dalam updater state React.

## [0.9.0] - 2026-12-11
### Ditambahkan
- Tile **Tren 24 jam** di atas kartu dashboard: satu grafik kecil per fitur (Bioflok, Air & pH, Hidroponik, Panel Surya). Karena satuannya beda-beda, setiap grafik punya skala sendiri dan tidak digabung dalam satu sumbu.
- Setiap grafik menampilkan nilai sekarang, arah perubahan 24 jam, dan pita hijau tipis sebagai batas aman (pH 6,5–8,5, suhu 24–32 °C, DO 5–9 mg/L). Arahkan kursor atau sentuh grafik untuk melihat nilai di jam tertentu. Klik nama fitur untuk membuka detailnya.
- Data diambil dari `GET /api/features/:id/history` yang sudah ada, diperbarui tiap 60 detik. Fitur yang offline menampilkan "Tidak terjangkau".

## [0.8.1] - 2026-12-11
### Dihapus
- Nomor urut (01, 02, 03, 04) di samping judul fitur pada kartu dashboard dan di header halaman detail fitur.

## [0.8.0] - 2026-12-10
### Ditambahkan
- Sidebar desktop bisa diperlebar dan diperkecil lewat tombol di bagian bawahnya. Saat diperkecil tampilannya sama seperti sebelumnya (hanya ikon). Saat diperlebar, setiap tombol menampilkan namanya (Dashboard, Notifikasi, Pengaturan, Bantuan, Mode gelap, Kontrol terkunci). Pilihan ini diingat oleh browser.

## [0.7.0] - 2026-12-10
### Ditambahkan
- Tombol **Bantuan** (ikon ?) di rail kiri desktop, di atas tombol mode gelap dan kunci, juga di navigasi bawah HP.
- Jendela Bantuan: cara membuka aplikasi (bioflok.local / hotspot alat), arti status, kontrol terkunci, tombol STOP, dan fungsi tombol SETUP. Bisa ditutup dengan ×, klik di luar, atau Esc.

### Diperbaiki
- Ikon navigasi dan mode gelap sekarang berupa SVG. Sebelumnya simbol teks (☾, ◔) tidak tampil di sebagian font Windows sehingga tombolnya terlihat kosong.

## [0.6.3] - 2026-12-10
### Diubah
- Judul README: singkatan "TS" ditulis lengkap menjadi "Aksara Desa Tulung Singkip 2026".

## [0.6.2] - 2026-12-10
### Diubah
- README: judul "IoT Bina Desa", versi saat ini, langkah rilis versi, tabel workflow GitHub Actions, dan struktur file terbaru.

## [0.6.1] - 2026-12-10
### Ditambahkan
- Workflow "Tag versi": tag `vX.Y.Z` dibuat otomatis di GitHub untuk setiap commit berawalan `vX.Y.Z:`. Tag untuk commit lama diambil dari `scripts/version-tags.txt`.

## [0.6.0] - 2026-12-10
### Ditambahkan
- Penomoran versi: `package.json`, CHANGELOG ini, dan tag git di setiap rilis.
- Versi aplikasi tampil di bawah halaman Pengaturan.

## [0.5.3] - 2026-12-10
### Diubah
- Footer setup: logo LPPM ITERA lalu KKN ITERA di kanan logo ITERA.
- Bina Desa paling kanan, tampil dengan lambang dan tulisan (tidak dipotong).
- Semua logo dalam satu baris; info WiFi alat pindah ke bawahnya.

## [0.5.2] - 2026-12-10
### Diubah
- Judul tab menjadi "IoT Bina Desa"; setelah setup, judulnya mengikuti halaman ("Home | IoT Bina Desa", dan seterusnya).

## [0.5.1] - 2026-12-10
### Diubah
- KM ITERA dipindah ke paling kanan di footer; logo ITERA dan Bina Desa ditambahkan.

## [0.5.0] - 2026-12-10
### Ditambahkan
- Footer logo di halaman setup.
- PIN dua langkah: "Masukkan PIN baru", lalu "Ulangi PIN".
### Dihapus
- Penanda "Mode setup mm:ss" di pojok kanan atas.
- Kartu "WiFi alat" di samping.
- Label "Beranda · bioflok.local".

## [0.4.0] - 2026-12-10
### Ditambahkan
- Popup password saat memilih WiFi, seperti di HP.
### Dihapus
- Daftar langkah di samping dan bar "Langkah x dari 8".

## [0.3.1] - 2026-12-10
### Diubah
- Teks abu-abu di langkah pilih WiFi dihapus.
### Diperbaiki
- "Simpan PIN" di onboarding gagal dengan pesan "PIN diperlukan".

## [0.3.0] - 2026-12-10
### Ditambahkan
- Preview publik di GitHub Pages (demo dan staging).
- `vercel.json`.

## [0.2.1] - 2026-12-10
### Ditambahkan
- Dokumen kontrak API (`docs/API.md`) dan panduan lingkungan (`docs/ENVIRONMENTS.md`).
- CI di GitHub Actions.

## [0.2.0] - 2026-12-10
### Ditambahkan
- Lapisan data: sumber simulasi dan alat (ESP32).
- Lingkungan development, staging, demo, dan production.
- Mock server ESP32.

## [0.1.0] - 2026-12-10
### Ditambahkan
- Aplikasi Bina Desa dari ekspor Figma Make.
