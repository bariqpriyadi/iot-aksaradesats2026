@AGENTS.md

## Versi dan commit (wajib)

Setiap commit adalah satu versi:

1. **Naikkan `version` di `package.json`** sesuai SemVer:
   - PATCH untuk perbaikan, teks, atau tampilan kecil;
   - MINOR untuk fitur atau layar baru;
   - MAJOR untuk perubahan kontrak API alat (`docs/API.md`).
2. **Tambahkan entri di `CHANGELOG.md`** dengan bagian Ditambahkan / Diubah / Diperbaiki / Dihapus.
3. **Tulis pesan commit** dengan format `vX.Y.Z: ringkasan singkat`, lalu isi body yang menjelaskan apa dan kenapa.
4. **Tag dibuat otomatis:** setelah push, workflow "Tag versi" (`.github/workflows/tag.yml`) memberi tag `vX.Y.Z` ke commit yang pesannya berawalan `vX.Y.Z:`. Kalau bisa push tag sendiri, boleh juga: `git tag -a vX.Y.Z -m "vX.Y.Z: ringkasan"` lalu `git push origin vX.Y.Z`.
5. **Push branch.**
