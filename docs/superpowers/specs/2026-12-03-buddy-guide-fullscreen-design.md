# Rancangan: logo "buddy", panduan batasan, layar penuh untuk bagian hasil

Tanggal: 2026-12-03. Ukuran: **proyek kecil-menengah** (tiga bagian, semuanya UI; tanpa endpoint, penyimpanan, atau pustaka baru). Disetujui pemilik: lanjut semua sekaligus, logo pilihan **A (Bubble Buddy + headphone)**; sisanya keputusan saya (dapat dikoreksi).

## Maksud
1. Logo yang mewakili judul: tokoh "buddy" (gelembung percakapan bermata dan tersenyum, berheadphone) yang menunjukkan teman belajar + audio + chat.
2. Header atas lebih menarik dan hidup.
3. Buku panduan di dalam aplikasi supaya pengguna tahu cara pakai dan semua batasan.
4. Semua bagian hasil (transkrip, poin kunci, kartu belajar) bisa dibuka layar penuh mengambang seperti Tanya Materi.

## Keputusan
- **Logo:** SVG orisinal buatan sendiri (bukan maskot yang sudah ada), komponen `Logo` bersama dipakai header dan layar masuk. Gerak halus: berkedip tiap beberapa detik dan sedikit naik-turun; mati otomatis di "kurangi gerakan" (aturan global yang ada).
- **Header:** logo lebih besar dengan bingkai putih, tombol "Panduan" di sisi kanan (di samping langkah), gradasi biru yang sudah ada. Teks lama tidak berubah.
- **Panduan:** jendela mengambang yang sama gayanya dengan layar penuh lainnya, dibuka dari tombol "Panduan" di header dan dari tautan "Panduan dan batasan" di layar masuk (jadi bisa dibaca sebelum masuk). Isi: cara pakai 4 langkah; tabel batasan yang **angkanya dibaca dari `src/config.ts`** (durasi, ukuran, unggahan per hari, panjang pertanyaan, jumlah ingatan chat) agar tidak pernah berbeda dari kenyataan; kuota kelas; sifat jawaban AI (hanya dari materi, bisa salah, periksa); privasi (audio tidak disimpan, teks ke Groq dan Google); catatan tersimpan hanya di browser ini; musik latar membuat transkrip mengarang.
- **Layar penuh:** satu hook dialog bersama (fokus terkunci, Esc, halaman belakang tidak bergulir, fokus kembali ke tombol) dipakai Tanya Materi, Transkrip, Poin Kunci, Kartu Belajar, dan Panduan. Komponen tidak disalin: isi tetap utuh saat dibuka/ditutup. Kartu belajar dan transkrip dapat tampilan lebih lega di layar penuh.

## Bukan tujuan / anti-tujuan
Bukan akun, bukan tema gelap, bukan pustaka baru. Tidak mengubah teks lama (judul, label, placeholder, "Pahami materi kuliah berbahasa Inggris"). Angka batasan tidak boleh ditulis ulang manual di panduan. Gerak mati saat "kurangi gerakan". Tidak ada geseran mendatar di 390 px.

## Pendekatan
Dipilih: hook bersama + komponen kecil `PanelHead`. Ditolak: portal/salinan isi (dua keadaan harus disinkronkan), pustaka dialog (dependensi baru).

## Diserahkan kepada pembangun
Gambar persis logo, redaksi panduan, ukuran dan jarak.
