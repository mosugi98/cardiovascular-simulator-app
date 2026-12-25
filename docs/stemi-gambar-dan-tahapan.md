# STEMI anterior: daftar gambar dan tahapan

Turunan dari `PRD.md`. Gambar dibuat di Gemini, obrolan "Indonesian Hospital Resuscitation", dengan menyunting dari gambar pertama agar orang dan ruang tetap sama.

## Gambar

Semua 12 gambar sudah dibuat (2026-12-25) dan menunggu pemeriksaan dokter. Berkas ada di `uji-gambar/`; lembar ringkas: `lembar-periksa.jpg`.

| Kode | Keadaan | Berkas | Catatan |
|---|---|---|---|
| A1 | Baru datang, tanpa alat | `04-dasar-bersih` | |
| A2 | Baru datang, nyeri | `A2` | |
| B1 | Alat terpasang, nyeri | `B1` | |
| B2 | Alat terpasang, nyeri berkurang | `B2` | |
| B3 | Memburuk, tanpa masker | `B3` | |
| B4 | Memburuk, masker reservoir | `B4` | dibuat ulang dari B3 |
| C1 | Henti jantung, kompresi | `C1` | dibuat ulang; sudut kamera berbeda, dokter berbaju jaga biru, pad kiri di sisi jauh sehingga tidak terlihat |
| C2 | Sirkulasi kembali | `C2` | |
| D1 | Didorong ke cath lab | `D1` | |
| Z1 | Dekat: nyeri | `Z1` | tanpa elektroda |
| Z2 | Dekat: memburuk | `05-dekat-memburuk` | tanpa elektroda |
| Z3 | Dekat: membaik | `Z3` | dengan elektroda |

`01-dasar`, `02-nyeri` (ada nasal kanul), dan `03-memburuk` (digantikan `B4`) tidak dipakai. Ukuran JPEG sekarang sekitar 9 MB untuk 12 gambar; diubah ke WebP agar di bawah 8 MB.

Monitor, EKG 12 sadapan, dan echo tetap digambar oleh kode. Foto monitor berlayar gelap, lalu angka dan gelombang ditumpuk di atasnya.

Alat yang dipasang di luar urutan (misalnya masker saat pasien masih stabil) tidak punya foto sendiri; ditandai dengan ikon pada gambar.

## Celah antara kasus sekarang dan PRD
- Pasien mati langsung saat keparahan penuh. PRD meminta VF yang bisa diresusitasi: perlu cabang baru di mesin simulasi.
- Obat diberikan sekali sentuh. PRD meminta pilihan dosis dan rute, lalu ulangan perawat.
- Belum ada keluarga, persetujuan tindakan, dan telepon.
- Hanya satu skor. PRD meminta tiga.
- Teks berbahasa Inggris.
- Kasus menulis usia 58; foto dibuat dengan acuan 55. Pakai 58 di teks.

## Tahapan
Tiap tahap bisa dicoba sendiri. Dikerjakan di cabang terpisah; tampilan lama tetap dipakai 8 kasus lain.

1. **Gambar.** Sudah dibuat; tinggal diperiksa dokter dan diperbaiki.
2. **Adegan foto.** Layar penuh dengan titik sentuh, monitor bergerak, foto berganti mengikuti keadaan (F1, F2, F4).
3. **Tim dan keluarga.** Instruksi obat tertutup, keluarga, persetujuan, telepon, batas teks (F3, F5).
4. **Henti jantung.** Cabang VF dan resusitasi.
5. **Debrief.** Tiga skor dan waktu penting (F6).
6. **Suara dan rilis.** Ucapan, offline, ubah `simulator.html` di CV Mastery, uji di HP.

F7 dan F8 (P1) sesudah itu.
