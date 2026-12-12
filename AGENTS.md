# Panduan untuk AI dan kontributor: EngLecture Buddy

Aplikasi web gratis untuk satu kelas: unggah atau rekam kuliah berbahasa Inggris, lalu dapat transkrip, terjemahan Indonesia bertanda menit, tanya jawab yang hanya berdasarkan transkrip, ringkasan, poin kunci, kartu belajar, dan catatan. Proyek kelompok 10, mata kuliah Computational Thinking dan AI. Baca `README.md` dan `docs/` untuk latar belakang sebelum mengubah perilaku aplikasi.

## Perintah
- `npm install`, lalu `npm test`, lalu `npm run build`. Semua harus berjalan tanpa galat sebelum commit.
- `npm test` menjalankan seluruh tes (logika, fungsi server, dan UI di Chromium lewat Playwright).
- Hasil build (`dist/`) disalin ke `app.js` dan `app.css` di root, dan **berkas root itu ikut di-commit** karena GitHub Pages menyajikannya. Setelah mengubah apa pun di `src/`, jalankan `npm run build`, lalu `cp dist/app.js app.js && cp dist/app.css app.css` dan commit hasilnya.

## Struktur
- `src/components/`: komponen tampilan (React 19, TSX). `src/lib/`: logika murni dan pembantu browser (audio, perekam, pembersihan transkrip, penyimpanan catatan, ekspor).
- `src/styles.css`: satu-satunya berkas gaya, termasuk animasi dan tema terang/gelap.
- `functions/api/`: fungsi server Cloudflare Pages (`transcribe`, `translate`, `chat`, `sections`, `keypoints`, `cards`, `quota`). `_prompts.ts` berisi instruksi AI, `_guards.ts` dan `_validate.ts` memeriksa keluaran AI sebelum dikirim ke pengguna.
- `tests/`: tes memakai runner bawaan Node lewat `tsx` dengan shim `tests/_vitest-shim.ts`.
- Tampilan juga dilayani dari GitHub Pages, tetapi API selalu di Cloudflare (`englecture-buddy.pages.dev`); `functions/_middleware.ts` mengatur CORS-nya.

## Aturan yang tidak boleh dilanggar
1. **Jangan menulis ulang atau memangkas berkas besar** (terutama `src/styles.css`). Ubah bagian yang perlu saja. Cek `git diff` sebelum commit: sebuah edit pernah menghapus sekitar 135 baris animasi tanpa disadari.
2. **Aturan inti jawaban AI**: jawaban hanya dari transkrip; bila tidak ada, jawab "tidak ada di materi"; istilah teknis tidak diterjemahkan; setiap kalimat menyimpan menit. Jangan melemahkan `_prompts.ts` atau `_guards.ts` tanpa tes baru yang membuktikan perilakunya tetap benar.
3. **Privasi**: audio tidak disimpan di server, dan teks persetujuan (`ConsentCheck.tsx`) harus tetap sesuai kenyataan. Jangan menambah penyimpanan data pengguna tanpa memperbarui teks itu.
4. **Rahasia**: `GROQ_API_KEY`, `GEMINI_API_KEY`, dan `ACCESS_CODE` hanya ada di dashboard Cloudflare atau `.dev.vars` (tidak ikut git). Jangan menulisnya di kode, tes, commit, atau percakapan.
5. **Batas**: durasi 30 menit, berkas 60 MB, dan kuota harian ada di `src/config.ts`. Panduan dan teks di tampilan mengambil angkanya dari sana; jangan menulis angka ganda di tempat lain.
6. **Tes**: tiap perubahan perilaku disertai tes. Tes yang gagal diperbaiki penyebabnya; jangan dihapus atau diubah agar lolos.
7. Bahasa antarmuka dan pesan galat: Bahasa Indonesia yang ramah dan jelas, tidak menyalahkan pengguna.

## Alur kerja
1. Buat branch baru (`git checkout -b jenis/nama-singkat`); jangan mendorong langsung ke `main`.
2. Kerjakan, jalankan `npm test` dan `npm run build`, salin hasil build ke root, commit.
3. Dorong branch dan buka pull request berisi ringkasan, hasil tes, dan tangkapan layar jika menyangkut tampilan.
4. Deploy ke Cloudflare dilakukan pemilik proyek: `npm run build && npx wrangler pages deploy dist --project-name englecture-buddy`.

## Pembagian lahan kerja yang disarankan
- Tampilan dan gaya (`src/styles.css`, `src/components/`): Ziyad (Desainer/Presenter).
- Teks panduan, tips, dokumen, dan koordinasi: Surya (Fasilitator).
- Logika data, pembersihan transkrip, aturan AI, dan tes: Yogaswara (Analisis CT).
Hindari dua orang mengedit berkas yang sama pada saat yang sama.
