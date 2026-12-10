# Rancangan: Penyegaran Tampilan EngLecture Buddy (mengikuti wireframe UTS)

Tanggal: 2026-11-30. Ukuran pekerjaan: **perubahan menengah** (hampir seluruhnya tampilan, ditambah pemutar audio lokal dan pencarian). Rancangan singkat ini tidak melewati pemeriksaan pembangun terpisah; pemilik proyek dapat meminta pemeriksaan itu.

## Maksud dan alasan

Aplikasi sudah berfungsi penuh dan diuji, tetapi seorang teman penguji menilai tampilannya "kosong". Pemilik proyek menjelaskan maksudnya: ingin tampilan **lebih menarik**, bukan fitur baru, dan ingin hasilnya **mirip wireframe** di dokumen UTS (layar tiga kolom dan layar "Tahap 01: Unggah"). Tujuannya agar aplikasi terasa seperti produk belajar yang utuh saat dibagikan ke kelas.

## Tujuan

- Tampilan mengikuti wireframe: header bermerek, bilah langkah 1-2-3 yang menyala sesuai tahap, kartu judul sesi, lencana menit `[mm:ss]`, istilah teknis sebagai chip biru, gelembung chat berlabel "AI Tutor", kartu proses tiga status, layar unggah besar dengan kartu tips.
- Layar awal tidak lagi tampak kosong (layar unggah penuh, bukan tiga kolom yang separuh kosong).
- Pemutar audio lokal yang tersinkron dengan transkrip, dan pencarian istilah di transkrip.
- Tetap nyaman di HP.

## Bukan tujuan

- Tombol Rekam, impor via tautan, format M4A/AAC, filter derau, "Mode Kuliah", avatar akun, preset mata kuliah, kuota mingguan, tampilan penyimpanan.
- Gelombang suara (diganti bilah progres; tidak menambah beban memori HP).
- Backend baru, pustaka UI baru, Figma atau alat desain lain.

## Anti-tujuan (dianggap gagal walau tampak bagus)

- Menampilkan klaim yang tidak benar: enkripsi AES-256, "GPT-4o", "klaster GPU", batas 60 menit atau 100 MB, kuota mingguan. Teks privasi tetap sesuai kenyataan (Groq untuk suara, Google untuk teks; rekaman tidak disimpan di server).
- Menyimpan atau mengunggah rekaman di luar proses transkripsi yang ada.
- Menambah penggunaan memori saat decode audio.
- Merusak 117 tes yang ada tanpa alasan. Tes yang bergantung pada teks atau struktur lama boleh diperbarui secara sengaja, dan perubahan itu dicatat.

## Pendekatan yang dipertimbangkan

- **A. Poles di atas kode dan CSS yang ada.** Risiko kecil, tetapi batas hasilnya terasa "dipoles".
- **B. Pindah ke pustaka UI (Tailwind dan sejenisnya).** Konsisten dan modern, tetapi alur build harus diubah dan semua komponen disentuh. Berisiko tanpa manfaat sepadan.
- **C. Rancang ulang tata letak dengan beberapa gambaran lebih dulu.** Paling berkarakter, tetapi lebih lama.
- **Dipilih (atas permintaan pemilik):** tata letak mengikuti wireframe yang sudah ada, dibangun di atas tumpukan teknologi saat ini (React, TypeScript, esbuild, CSS biasa), tanpa Figma dan tanpa dependensi baru. Ini setara A dengan target visual dari wireframe, sehingga tidak perlu tahap rancangan ulang C.

## Keputusan rancangan

Keputusan pemilik proyek: ikuti wireframe; sertakan pemutar audio dan pencarian; tanpa Figma. Selebihnya adalah keputusan saya (dapat dikoreksi).

1. **Header:** logo (SVG sederhana), nama, bilah langkah. Langkah 1 menyala saat membaca/mentranskripsi audio, langkah 2 saat menerjemahkan, langkah 3 setelah terjemahan siap.
2. **Layar unggah** (belum ada transkrip): area seret-dan-lepas besar dengan tombol "Pilih Berkas dari Komputer"; format `.mp3 .wav`, maksimal 30 menit dan 60 MB (angka sebenarnya dari `src/config.ts`); kotak persetujuan; isian "Istilah tambahan"; kartu "Tips Rekaman" (dekatkan mikrofon, tanpa musik latar, istilah tambahan, catatan privasi yang benar); kartu info berkas setelah dipilih (nama, ukuran, durasi); daftar "Catatan Anda" sebagai "Sesi Terbaru".
3. **Alur tetap:** memilih berkas langsung memulai pemrosesan (tidak ada tombol "Mulai" tambahan), supaya perilaku dan tes yang ada tidak berubah. Keputusan saya.
4. **Kartu proses** memakai tiga status jujur: "Membaca audio", "Mengubah suara menjadi teks", "Menerjemahkan", dengan bilah progres dari `onProgress` yang sudah ada. "Membersihkan noise" dari wireframe tidak dipakai karena aplikasi tidak menyaring noise.
5. **Layar hasil** (tiga kolom): kolom kiri input/pemutar/info berkas; tengah transkrip dua bahasa dengan lencana menit, chip istilah, ikon edit, kotak cari; kanan chat dan Poin Kunci. Kartu judul sesi di atas berisi nama berkas, durasi, dan tombol Ekspor. Bilah "Konfirmasi dan Simpan Catatan" tetap wajib tampil.
6. **Chat:** gelembung "Anda" dan "AI Tutor", tombol Salin, chip sumber menit tetap, jawaban "tidak ada di materi" tetap.
7. **Pemutar audio lokal:** rekaman diputar dari `URL.createObjectURL(file)` di browser; putar/jeda, mundur/maju 10 detik, bilah progres, kecepatan 0,75x/1x/1,25x/1,5x. Menekan lencana menit atau chip sumber melompat ke detik itu dan memutar. Baris yang sedang diputar menyala. URL objek dilepas saat batal, saat berkas baru dipilih, dan saat keluar. Pada catatan tersimpan dibuka dari "Catatan Anda", pemutar tidak ada dan ditampilkan keterangan "Audio tidak tersimpan; hanya teks".
8. **Pencarian:** kotak cari menyaring baris transkrip (Inggris atau Indonesia, tidak peka huruf besar-kecil) dengan sorotan.
9. **Gaya:** biru `#2563eb` dipertahankan sebagai identitas; latar abu kebiruan terang; kartu sudut 12-16 px; label kecil memakai font monospace sistem; tanpa font eksternal.
10. **Responsif:** satu kolom di HP; urutan input, transkrip, chat; bilah konfirmasi tidak melayang di HP.
11. **Footer** jujur: nama, tahun, "Suara diproses Groq, teks oleh Google; rekaman tidak disimpan di server."

## Verifikasi

- Seluruh suite tes tetap hijau (perubahan tes dicatat).
- Tes baru: pemutar (lompat ke detik, kecepatan, pelepasan URL), pencarian, status tahap.
- Tangkapan layar Playwright (laptop 1440 px dan HP 390 px) untuk layar unggah dan layar hasil, dikirim ke pemilik untuk dinilai **sebelum deploy**.
- Uji manual pemilik di HP setelah deploy.

## Diserahkan kepada pembangun

Struktur komponen (misalnya komponen `Header`, `AudioPlayer`, `Dropzone`), nama kelas CSS, ikon SVG inline, dan cara memetakan status pemrosesan ke tiga tahap.
