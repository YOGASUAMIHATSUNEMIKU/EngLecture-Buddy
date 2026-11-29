# EngLecture Buddy

Aplikasi web untuk satu kelas: unggah audio kuliah Inggris → transkrip Inggris + terjemahan Indonesia bertanda menit → chat dan poin kunci yang hanya berdasarkan transkrip → konfirmasi dan simpan.

Desain: `docs/superpowers/specs/2026-11-29-englecture-buddy-design.md` · Rencana: `docs/superpowers/plans/2026-11-29-englecture-buddy.md`

## Perintah
```
npm install          # pasang dependensi (butuh jaringan)
npm test             # 73 tes (logika, fungsi server, UI di Chromium via Playwright)
npm run build        # hasil di dist/
```
Catatan: build memakai esbuild (`build.mjs`) dan tes memakai runner bawaan Node lewat `tsx` dengan shim `tests/_vitest-shim.ts`, karena Vite/Vitest tidak bisa dipasang di lingkungan pembuatan. Setelah `npm install` berjalan normal, boleh diganti ke Vite/Vitest (hapus shim dan `paths` di `tsconfig.json`).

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
