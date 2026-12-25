# PRD: Ruang Resusitasi (simulasi pasien UGD)
> Simulasi UGD berbasis foto untuk PPDS kardiologi dan dokter umum, agar terlatih mengambil keputusan, memimpin tim, dan berkomunikasi dengan pasien serta keluarga.

Status: Draf · Diperbarui: 2026-12-25

Berlaku untuk simulator yang ditampilkan CV Mastery di `simulator.html`. Versi pertama mencakup satu kasus: STEMI anterior.

## 1. Masalah dan pengguna
**Pengguna:** PPDS kardiologi dan dokter umum yang berlatih sendiri, paling sering di HP, satu kasus 10–15 menit.

**Masalah:** simulator terasa seperti mengisi formulir, bukan menangani pasien di UGD. Layar penuh teks dan daftar tombol, gambar berupa ilustrasi, dan tidak ada tekanan dari orang di sekitar.

## 2. Tujuan
Tiga kemampuan, masing-masing dengan skor sendiri:
1. **Klinis:** triase ABCDE, mengenali kondisi yang mengancam nyawa, dan memberi tindakan yang benar tepat waktu.
2. **Kepemimpinan tim:** memberi instruksi lengkap (obat, dosis, rute) dan memastikan instruksi dikerjakan (*closed-loop communication*).
3. **Komunikasi:** anamnesis singkat, menjelaskan kondisi, meminta persetujuan tindakan, dan menenangkan keluarga.

## 3. Non-tujuan (versi ini)
- Obrolan bebas dengan AI; dialog ditulis per kasus.
- Perintah suara lewat mikrofon.
- Ruang 3D yang bisa dijelajahi dan VR.
- Multiplayer atau latihan tim.
- Kasus baru di luar 9 yang ada; 8 kasus selain STEMI belum diubah.
- Video bergerak penuh.
- Akun, server, dan nilai terpusat.

## 4. Metrik keberhasilan
Angka usulan, belum dikonfirmasi (bagian 8).
- Uji coba pada minimal 3 PPDS atau dokter umum: semuanya menyelesaikan kasus tanpa dijelaskan cara pakainya.
- Menit ke EKG pada percobaan kedua lebih kecil daripada percobaan pertama pada minimal 2 dari 3 penguji.
- Minimal 2 dari 3 penguji memberi nilai 4 atau lebih (skala 5) untuk "terasa seperti di UGD".
- Seorang kardiolog memeriksa semua gambar dan alur, dengan 0 kesalahan alat atau klinis yang tersisa saat rilis.

## 5. Fitur

### F1. Adegan UGD (P0)
Sebagai peserta, saya ingin berdiri di sisi pasien dan menyentuh langsung yang ingin saya pakai.
- [ ] Ruang resusitasi rumah sakit Indonesia tampil sebagai foto memenuhi layar, berisi pasien, perawat, dokter, dan keluarga.
- [ ] Pasien, monitor, mesin EKG, troli obat, echo, telepon, perawat, dan keluarga bisa disentuh langsung pada gambar.
- [ ] Setiap objek yang bisa disentuh punya area sentuh minimal 44 × 44 px, punya nama untuk pembaca layar, dan bisa dipilih dengan keyboard.
- [ ] Tombol bantuan menandai semua objek yang bisa disentuh.
- [ ] Di HP tegak selebar 360 px tidak ada gulir ke samping, dan seluruh objek bisa dicapai.

### F2. Pasien yang berubah (P0)
Sebagai peserta, saya ingin membaca keadaan pasien dari penampilannya.
- [ ] Ada foto berbeda untuk minimal 5 keadaan: nyeri dada, memburuk (pucat, berkeringat, sesak), tidak sadar, henti jantung dengan kompresi, dan membaik.
- [ ] Pasien, perawat, dokter, keluarga, dan ruangan dikenali sebagai orang dan tempat yang sama di semua foto.
- [ ] Napas, keringat, dan monitor bergerak sesuai keadaan; gerak dimatikan bila pengguna meminta pengurangan animasi.
- [ ] Alat yang dipasang (oksigen, infus, elektroda, pad defibrilator) terlihat pada pasien.
- [ ] Keadaan pasien berubah akibat tindakan yang benar, salah, atau terlambat.

### F3. Tim dan keluarga (P0)
Sebagai peserta, saya ingin orang di sekitar bereaksi agar terlatih memimpin dan berkomunikasi.
- [ ] Perawat melaporkan tanda vital dan perubahan keadaan tanpa diminta.
- [ ] Instruksi obat diberikan dengan memilih obat, dosis, dan rute; perawat mengulangnya, peserta mengonfirmasi, baru dikerjakan.
- [ ] Perawat mempertanyakan minimal dosis keliru dan obat yang kontraindikasi.
- [ ] Keluarga bertanya atau panik pada minimal 3 momen; peserta memilih jawaban.
- [ ] Persetujuan tindakan (PCI) diminta dari pasien atau keluarga, dengan penjelasan manfaat dan risiko yang dipilih peserta.
- [ ] Konsulen atau cath lab dihubungi lewat telepon, dengan laporan yang disusun dari pilihan.

### F4. Alat klinis (P0)
- [ ] Monitor menampilkan gelombang bergerak, angka, dan alarm yang sesuai keadaan.
- [ ] EKG 12 sadapan tampil seperti kertas EKG, bisa diperbesar.
- [ ] Stetoskop, echo, dan pemeriksaan penunjang yang sekarang ada di kasus STEMI tetap bisa dipakai.
- [ ] Gelombang EKG dan monitor digambar oleh kode, bukan oleh pembuat gambar AI.

### F5. Hemat teks (P0)
- [ ] Paling banyak satu balon ucapan tampil pada satu waktu, maksimal 15 kata.
- [ ] Pilihan jawaban maksimal 3 buah, masing-masing maksimal 10 kata.
- [ ] Hasil pemeriksaan dan riwayat tindakan hanya tampil bila dibuka, lalu bisa ditutup.
- [ ] Selama kasus berjalan, tidak ada paragraf penjelasan di layar.
- [ ] Semua ucapan punya teks, sehingga kasus bisa diselesaikan tanpa suara.

### F6. Debrief (P0)
- [ ] Tampil tiga skor terpisah: klinis, kepemimpinan tim, komunikasi.
- [ ] Garis waktu menandai tiap keputusan sebagai membantu, membahayakan, atau tanpa efek.
- [ ] Tampil menit ke EKG, menit ke obat awal, dan menit ke aktivasi cath lab, dibandingkan dengan target pedoman.
- [ ] Tindakan penting yang terlewat didaftar, masing-masing dengan alasan dan sumber.

### F7. Mode tantangan (P1)
- [ ] Waktu berjalan nyata dan bisa dijeda.
- [ ] Ada gangguan, misalnya keluarga menyela saat henti jantung.

### F8. Ulangi momen (P1)
- [ ] Dari debrief, peserta bisa memulai lagi dari keputusan yang dinilai membahayakan.

## 6. Alur utama
1. Saya membuka kasus. Pasien didorong masuk diantar keluarga, dan perawat menyebut keluhan utama.
2. Saya melakukan triase dan pemeriksaan awal dengan menyentuh pasien dan alat.
3. Saya meminta EKG dan membacanya.
4. Saya memberi instruksi obat awal dan mengonfirmasi ulangan perawat.
5. Saya menanyai pasien, menjelaskan kondisi kepada keluarga, dan meminta persetujuan.
6. Saya menelepon untuk mengaktifkan cath lab.
7. Bila terlambat atau salah, pasien memburuk, bisa sampai VF, dan saya memimpin resusitasi.
8. Kasus berakhir, lalu saya membaca debrief.

## 7. Batasan teknis
- Situs statis di GitHub Pages; tanpa server, akun, atau permintaan ke domain lain.
- HP tegak mulai 360 px dan laptop; Chrome, Edge, Firefox.
- Bahasa Indonesia; istilah medis baku tetap bahasa asli. Menggantikan teks Inggris pada kasus STEMI.
- Setelah dibuka sekali, kasus bisa dimainkan offline. `simulator.html` di CV Mastery saat ini menolak tampil saat offline, jadi perlu diubah.
- Ditampilkan di dalam iframe CV Mastery; suara baru menyala setelah sentuhan pengguna, dan bisa dimatikan.
- **Gambar dan suara buatan AI**, disimpan di repo. Ini menggantikan syarat 3 `spec/ui-v2.md` (semua gambar dan suara dibuat di peramban) untuk foto dan ucapan. Orang dan rumah sakit fiktif, tanpa logo asli, dan diberi label "simulasi".
- Unduhan awal satu kasus maksimal 8 MB (usulan).
- Biaya: utamakan paket gratis; tiap pengeluaran perlu persetujuan pemilik lebih dulu.
- Token: model tinggi hanya untuk menetapkan wajah, ruang, dan gaya; pekerjaan rutin memakai Sonnet.
- Alur dan dosis mengikuti pedoman ESC dan PERKI, tercatat di `docs/clinical-content-review.md`. Berlabel "belum ditinjau dokter" sampai diperiksa kardiolog. Bukan alat keputusan klinis.

## 8. Pertanyaan terbuka
1. Layanan pembuat gambar dan suara mana yang dipakai, apakah paket gratisnya cukup, dan apakah lisensinya membolehkan publikasi di repo publik?
2. Bisakah layanan itu menjaga wajah dan ruangan tetap sama di semua foto? Perlu dicoba dengan 3 foto sebelum produksi penuh.
3. Siapa kardiolog peninjau?
4. Apakah angka di bagian 4 dan batas 8 MB disetujui?
5. Delapan kasus lain tetap tampil dengan desain lama berdampingan dengan STEMI (anggapan saat ini), atau disembunyikan?
6. Apakah mode belajar (waktu bergerak per tindakan) tetap menjadi mode P0?
