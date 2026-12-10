# Rancangan: Layar Masuk (kode akses) yang Hidup

Tanggal: 2026-12-02. Ukuran: **perubahan kecil** (satu layar, satu pemeriksaan kode, animasi CSS). Rancangan ringkas ini tidak melewati pemeriksaan pembangun terpisah.

## Maksud dan alasan

Teman-teman pemilik proyek bilang layar memasukkan kode aneh. Memang: kartunya menempel di pojok kiri atas dengan sisa layar kosong, tanpa logo atau penjelasan, sisa dari tampilan lama. Ini kesan pertama setiap pengguna. Pemilik ingin tampilan yang lebih interaktif dan bergerak; untuk saat ini hanya layar ini (animasi di layar lain menyusul sebagai pekerjaan terpisah).

Temuan tambahan: kode **tidak diperiksa saat dimasukkan**; kode salah tetap masuk dan baru ditolak saat unggah pertama.

## Tujuan

1. Layar masuk yang rapi di tengah: ikon dan nama aplikasi, satu kalimat tentang kegunaannya, kartu isian kode, dan tiga langkah singkat (unggah rekaman, baca terjemahan, tanya AI).
2. Interaktif: tombol mata untuk melihat atau menyembunyikan kode, kolom menyala saat difokus, tombol berubah "Memeriksa…" selagi diperiksa, kartu bergetar bila kode salah.
3. Gerak halus: logo, kartu, dan langkah muncul berurutan; aplikasi muncul dengan transisi singkat setelah masuk. Semua gerak dimatikan bila pengguna memilih "kurangi gerakan" di perangkatnya.
4. Kode diperiksa saat masuk; salah langsung terlihat di layar masuk.

## Bukan tujuan

- Animasi di layar lain (transkrip, kartu belajar, chat): pekerjaan berikutnya.
- Endpoint baru, pustaka animasi, atau perubahan arti kode akses.
- Akun per pengguna atau batas percobaan.

## Anti-tujuan (gagal walau tampak bagus)

- Gerak yang menunda pengguna: tiap animasi di bawah 0,5 detik dan tidak pernah menghalangi mengetik atau menekan tombol.
- Gerak yang tetap jalan saat "kurangi gerakan" aktif.
- Pengguna sah terkunci karena jaringan putus atau server gagal: bila pemeriksaan tidak bisa memastikan (jaringan, status 5xx), pengguna tetap masuk dan server menjadi penentu akhir seperti sebelumnya.
- Layar bergulir mendatar atau teks terpotong di 390 px.
- Mengubah teks yang dipakai tes lama: placeholder "Kode akses kelas", judul "Masuk ke kelas", tombol "Masuk".

## Pendekatan yang dipertimbangkan

- **Kartu di tengah dengan penjelasan di bawah (dipilih):** sederhana, sama di laptop dan HP, murah dibuat.
- Layar terbelah (merek di kiri, formulir di kanan): lebih megah di laptop, tetapi di HP tetap harus ditumpuk dan butuh dua tata letak; ditolak untuk saat ini.
- Hanya merapikan gaya tanpa interaksi: tidak menjawab keinginan "lebih interaktif dan bergerak".

## Keputusan rancangan

Pilihan pemilik: mulai dari layar masuk saja. Selebihnya keputusan saya (dapat dikoreksi).

1. **Pemeriksaan kode:** `checkCode(code): Promise<"ok" | "wrong" | "unknown">` di `src/lib/api.ts`, memakai `GET /api/quota` yang sudah dilindungi kode akses: status 401 → `"wrong"`; 200 → `"ok"`; jaringan putus, 5xx, atau hal lain → `"unknown"` (pengguna tetap masuk). Hasil `"ok"` membawa kuota yang sama, supaya **total hanya satu permintaan `/api/quota` per masuk** (tes lama "reads the quota once after login" harus tetap lulus tanpa diubah).
2. **Tes lama yang artinya berubah:** "a 401 on the quota does not sign the user out" dihapus dan digantikan tes penolakan di layar masuk (kode salah = tetap di layar masuk dengan pesan).
3. **Pesan galat** kode salah: "Kode akses salah. Periksa lagi kode dari ketua kelas." Kolom tetap berisi apa yang diketik.
4. **Teks isian:** judul "Masuk ke kelas", placeholder "Kode akses kelas", tombol "Masuk" (selagi diperiksa: "Memeriksa…", nonaktif), tombol mata dengan label "Tampilkan kode" / "Sembunyikan kode" dan `aria-pressed`. Kolom bertipe sandi secara bawaan.
5. **Ikon dan tiga langkah** memakai gaya yang sama dengan header aplikasi; tiga langkah: "1 Unggah rekaman", "2 Baca terjemahan", "3 Tanya AI".
6. **Gerak:** hanya CSS (transisi dan `@keyframes`). Satu aturan global `@media (prefers-reduced-motion: reduce)` mematikan semua animasi dan transisi di seluruh aplikasi, supaya animasi berikutnya otomatis patuh. Getar galat dan kemunculan berurutan memakai kelas CSS yang dipasang dari React.

## Verifikasi

- Tes Playwright: layar masuk menampilkan nama, kalimat kegunaan, dan tiga langkah; kode salah (401) → tetap di layar masuk, pesan tampil, isian utuh, tanpa masuk; kode benar → masuk; 500 dan jaringan putus → tetap masuk; tepat satu permintaan `/api/quota` setelah masuk; tombol mata mengubah tipe kolom dan label; tombol nonaktif dan "Memeriksa…" selagi pemeriksaan berjalan; `emulateMedia({ reducedMotion: "reduce" })` membuat durasi animasi kartu hampir nol; 390 px tanpa geseran mendatar.
- Seluruh suite hijau (231 tes sebelumnya, kecuali satu tes yang diganti, lihat butir 2); tangkapan layar laptop dan HP dikirim ke pemilik sebelum deploy.

## Diserahkan kepada pembangun

Warna dan jarak persisnya, nama kelas CSS, urutan jeda animasi, bentuk ikon mata.
