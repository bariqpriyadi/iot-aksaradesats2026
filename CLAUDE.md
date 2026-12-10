@AGENTS.md

## Versi dan commit (wajib)

Setiap commit adalah satu versi:

1. **Naikkan `version` di `package.json`** sesuai SemVer:
   - PATCH untuk perbaikan, teks, atau tampilan kecil;
   - MINOR untuk fitur atau layar baru;
   - MAJOR untuk perubahan kontrak API alat (`docs/API.md`).
2. **Tambahkan entri di `CHANGELOG.md`** dengan bagian Ditambahkan / Diubah / Diperbaiki / Dihapus.
3. **Tulis pesan commit** dengan format `vX.Y.Z: ringkasan singkat`, lalu isi body yang menjelaskan apa dan kenapa.
4. **Buat tag beranotasi:** `git tag -a vX.Y.Z -m "vX.Y.Z: ringkasan"`.
5. **Push branch beserta tag-nya:** `git push origin <branch> --follow-tags`.
