# Rancangan: Warna layar utama dan gerak di layar lain

Tanggal: 2026-12-03. Ukuran: **perubahan kecil** (CSS dan sedikit kelas di React; tanpa fitur, endpoint, atau pustaka baru).

## Maksud
Pemilik ingin layar setelah masuk kelas lebih berwarna dan enak dilihat, dan layar lain bergerak halus. Pilihan pemilik: **tetap sesuai tampilan wireframe UTS** (identitas biru, tata letak sama), bukan gaya baru (ungu/gelap).

## Tujuan
1. Layar utama lebih hidup dalam palet wireframe: biru `#2563eb`, latar abu kebiruan, kartu putih sudut bulat. Warna hanya ditambah sebagai nuansa biru dan satu aksen pendamping (hijau untuk kuota/sukses, kuning lembut untuk tips).
2. Header: latar gradasi biru lembut (biru ke biru muda), sapaan singkat; langkah 1-2-3 tetap.
3. Setiap kartu punya ikon bulat berwarna dan garis atas tipis berwarna; paragraf izin dalam kotak biru muda; area seret-file berlatar biru muda dengan tombol biru pekat (bukan abu-abu) yang menyala saat disorot atau saat file diseret masuk.
4. Gerak (CSS saja, di bawah 0,5 dtk, patuh aturan global "kurangi gerakan"): kartu utama muncul berurutan; tombol terangkat saat disorot; kilau pada bilah proses; pesan chat muncul dari bawah; baris transkrip yang sedang diputar menyala halus; kartu belajar berputar 3D saat dibalik; perayaan kecil saat semua kartu dipahami.

## Bukan tujuan
Tata letak baru, font eksternal, pustaka animasi, mode gelap, mengubah teks yang dipakai tes.

## Anti-tujuan
Gerak yang menghalangi klik atau mengetik; gerak yang tetap jalan saat "kurangi gerakan" aktif; geseran mendatar di 390 px; kontras teks turun (teks tetap gelap di atas latar terang); teks dan label lama berubah.

## Pendekatan
- **Dipilih:** perluas gaya yang ada dalam palet wireframe (setara opsi C yang diperkaya ikon, tint, dan gerak).
- Ditolak: opsi A (ungu, menyimpang dari wireframe), opsi B (gelap, kurang ramah).

## Diserahkan kepada pembangun
Nilai warna persis, nama kelas, urutan jeda animasi, bentuk ikon.

## Verifikasi
Tes UI: teks lama tetap; `prefers-reduced-motion` mematikan animasi baru; 390 px tanpa geseran mendatar; kartu belajar tetap dapat dibalik dan difokus. Seluruh suite hijau (249 tes). Tangkapan layar laptop dan HP dikirim sebelum deploy.
