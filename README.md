# EngLecture Buddy

Aplikasi web untuk satu kelas: unggah audio kuliah Inggris → transkrip Inggris + terjemahan Indonesia bertanda menit → chat dan poin kunci yang hanya berdasarkan transkrip → konfirmasi dan simpan.

Desain: `docs/superpowers/specs/2026-11-29-englecture-buddy-design.md` · Rencana: `docs/superpowers/plans/2026-11-29-englecture-buddy.md`

## Perintah
```
npm install          # pasang dependensi (butuh jaringan)
npm test             # seluruh tes (logika, fungsi server, UI di Chromium via Playwright)
npm run build        # hasil di dist/
```
Catatan: build memakai esbuild (`build.mjs`) dan tes memakai runner bawaan Node lewat `tsx` dengan shim `tests/_vitest-shim.ts`, karena Vite/Vitest tidak bisa dipasang di lingkungan pembuatan. Setelah `npm install` berjalan normal, boleh diganti ke Vite/Vitest (hapus shim dan `paths` di `tsconfig.json`).

## Cara melanjutkan proyek (tim)
Aturan lengkap ada di `AGENTS.md` (juga dibaca oleh asisten AI pengodean). Ringkasnya:
1. `git clone https://github.com/YOGASUAMIHATSUNEMIKU/EngLecture-Buddy`, lalu `npm install` dan `npm test` sampai hijau.
2. `git checkout -b jenis/nama-singkat` untuk tiap pekerjaan; jangan mendorong langsung ke `main`.
3. Setelah selesai: `npm test`, `npm run build`, salin `dist/app.js` dan `dist/app.css` ke root (`cp dist/app.js app.js && cp dist/app.css app.css`), commit, `git push`, buka pull request.
4. Periksa `git diff` sebelum commit supaya tidak ada bagian berkas yang hilang tanpa sengaja. Pemilik proyek yang merge dan men-deploy ke Cloudflare.
5. Kunci API dan kode akses tidak pernah ditulis di repo atau dibagikan lewat chat.

## Tayang di Cloudflare Pages (gratis)
1. `npx wrangler kv namespace create BUDGET`, tempel id ke `wrangler.toml`.
2. Atur rahasia `GROQ_API_KEY`, `GEMINI_API_KEY`, `ACCESS_CODE` dan variabel `GROQ_MODEL`, `GEMINI_MODEL`, `DAILY_AUDIO_SECONDS_CAP` (detik audio per hari untuk seluruh kelas; mulai dari ±40 orang × satu kuliah × durasi, lalu sesuaikan dengan kuota hasil uji).
3. `npm run build && npx wrangler pages deploy dist`.
4. **Jalankan uji spike dulu** (`docs/spike-results.md`) sebelum membagikan ke kelas; hasilnya menentukan `MAX_AUDIO_SECONDS` di `src/config.ts`.

Nama model dan batas kuota Groq/Gemini tidak ditulis permanen dan belum diverifikasi; cek dokumentasi terbaru masing-masing.

## Ketentuan data layanan gratis (dicek 2026-11-29)
- **Google Gemini API, layanan gratis:** isi yang dikirim (di sini: teks transkrip dan pertanyaan) dapat dipakai Google untuk meningkatkan produk dan modelnya, dan peninjau manusia dapat membacanya. Layanan berbayar tidak memakainya untuk itu. Ketentuan berlaku 23 Maret 2026, sumber: https://ai.google.dev/terms
- **Groq:** secara bawaan tidak menyimpan data permintaan inferensi (termasuk audio); log sementara hingga 30 hari untuk keandalan/penyalahgunaan dapat ada, dan Zero Data Retention bisa diaktifkan di Data Controls. Halaman itu tidak menyatakan apakah Groq melatih model dari data pelanggan. Sumber: https://console.groq.com/docs/your-data
- Teks persetujuan di `src/components/ConsentCheck.tsx` mengikuti temuan ini. Periksa ulang ketentuan sebelum rilis.

## Tampilan (diperbarui 2026-11-30)

Tampilan mengikuti wireframe UTS: header dengan langkah 1-2-3, layar unggah dengan kartu "Tips Rekaman", kartu proses tiga status, transkrip dua bahasa dengan lencana menit dan kotak cari, chat "AI Tutor", dan pemutar audio. **Pemutar hanya aktif selama sesi berjalan**: rekaman diputar dari berkas di browser dan tidak pernah disimpan, jadi catatan yang dibuka dari "Catatan Anda" hanya berisi teks. Di HP, urutan halaman hasil: pemutar, transkrip, chat, lalu unggah.

## Kuota dan kartu belajar (diperbarui 2026-12-02)

- **Indikator kuota:** `GET /api/quota` membaca penghitung audio harian yang sama dengan pembatas server (KV `BUDGET`, hari Jakarta). Angkanya **perkiraan untuk seluruh kelas** dan tidak mencakup batas per jam Groq. Bila KV tidak terbaca, binding `BUDGET` hilang, atau `DAILY_AUDIO_SECONDS_CAP` bukan angka positif, server menjawab `{available:false}` dan indikator disembunyikan (tidak pernah angka palsu, dan unggahan tidak diblokir). Sebelum mengunggah, rekaman yang lebih panjang dari sisa kuota ditolak dengan pesan jelas.
- **Kartu belajar:** `POST /api/cards` membuat 6-10 kartu balik dari transkrip (satu permintaan Gemini per pembuatan). `guardCards` membuang kartu tanpa depan/belakang, terlalu panjang (depan maks 120, belakang maks 300 karakter), ganda, atau yang menitnya bukan awal kalimat nyata; maksimal 10 kartu. Antrean belajar ("Sudah paham" / "Ulangi") hanya ada di memori. Kartu ikut tersimpan opsional bersama catatan (`cards` pada `Note`) dan masuk ke ekspor Markdown; status paham tidak disimpan. Catatan lama tanpa kartu atau dengan kartu rusak tetap terbuka.

## Catatan hasil review akhir (perlu diketahui sebelum rilis)
- **Batas durasi sekarang 30 menit** (`MAX_AUDIO_SECONDS = 1800`, file maks. 60 MB), bukan 60 menit, sampai uji spike membuktikan 60 menit layak di HP kelas menengah. Browser harus mendekode seluruh file sebelum dipotong; 60 menit bisa memakan ratusan MB memori. Kuliah lebih panjang diunggah dalam beberapa bagian.
- **Batas harian server (`DAILY_AUDIO_SECONDS_CAP`) bersifat longgar.** KV tidak atomik dan membatasi tulis per kunci, jadi penghitung bisa meleset saat banyak orang unggah bersamaan, dan bila KV error permintaan tetap dilewatkan. Batas keras sesungguhnya adalah kuota Groq. Bila batas harus tepat, ganti dengan Durable Objects atau D1.
- **Kode akses dibandingkan dengan waktu konstan, tetapi tidak ada pembatasan percobaan.** Pakai kode acak ≥16 karakter dan pasang aturan Rate Limiting Cloudflare untuk `/api/*`.
- **Pemakaian Gemini tidak dibatasi di server**, hanya oleh kuota tier gratis Google.
- Batas unggah per browser (`MAX_UPLOADS_PER_DAY = 3`) hanya pelindung ringan di sisi klien dan bisa dilewati.
- Terjemahan dikirim per 40 kalimat dari browser; bila gagal, transkrip Inggris tetap ada dan ada tombol "Coba terjemahkan lagi". Potongan audio yang gagal dicoba ulang otomatis (maks. 3 kali) untuk galat jaringan/5xx.
- batas
