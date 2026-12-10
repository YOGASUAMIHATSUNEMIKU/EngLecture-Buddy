---
judul: EngLecture Buddy - serah terima untuk AI lain
diperbarui: 2026-12-01
tags:
  - proyek
  - handoff
---

# EngLecture Buddy: serah terima

> [!summary] Untuk AI yang membaca ini
> Pemilik proyek (mahasiswa Indonesia, paket Claude gratis, laptop Windows) membangun proyek ini dengan "vibe coding" dan memakai AI untuk menulis kodenya. Baca berkas ini dari atas ke bawah sebelum mengubah apa pun. Jawab dalam bahasa Indonesia yang sederhana, tanpa jargon berlebihan. Pemilik sering berkata "sesuaikan saja dengan kemampuanmu": ambil keputusan masuk akal, sebutkan, lalu lanjut.

## 1. Apa ini
Aplikasi web gratis untuk menerjemahkan dan memahami rekaman kuliah berbahasa Inggris: unggah audio, dapat transkrip + terjemahan Indonesia, tanya jawab (AI Tutor), poin kunci, pemutar audio yang sinkron, dan catatan yang bisa diekspor. Untuk kelas ±40 orang, lalu teman dan umum. **Harus tetap 100% gratis.** Kriteria sukses: pengguna bisa menerjemahkan dan memahami materi kuliah lewat chatbot. Kriteria ini sudah terpenuhi dan aplikasi sudah tayang di `englecture-buddy.pages.dev`.

## 2. Arsitektur (jangan diubah tanpa alasan kuat)
- Front end: React + TypeScript, dibundel esbuild (`build.mjs` -> `dist/app.js`, `app.css`, `index.html`). Tanpa framework lain.
- Back end: Cloudflare Pages Functions di `functions/api/*` (`transcribe`, `translate`, `chat`, `keypoints`, `quota`, `cards`, `sections`).
- Penyimpanan: KV `BUDGET` hanya untuk penghitung kuota audio harian (kunci `budget:<YYYY-MM-DD hari Jakarta>`, tidak atomik, boleh gagal terbuka). Catatan pengguna di `localStorage` kunci `englecture:notes`. **Server tidak pernah menyimpan audio.**
- Transkripsi: Groq `whisper-large-v3-turbo`. Terjemahan, chat, poin kunci: Gemini (`GEMINI_MODEL`, sekarang `gemini-3.5-flash-lite`).
- Akses: kode kelas `ACCESS_CODE` (kata sandi buatan pemilik, boleh dibagikan ke kelas). Kunci API (`GROQ_API_KEY`, `GEMINI_API_KEY`) **rahasia, tidak pernah dibagikan atau ditulis di berkas**. Nilai rahasia tidak bisa dibaca kembali dari Cloudflare.

## 3. Batas penting
- `MAX_AUDIO_SECONDS` 1800 (30 menit), `MAX_FILE_BYTES` 60 MB, `CHUNK_SECONDS` 300, `TRANSLATE_BATCH` **40** (100 pernah gagal 502 pada kuliah 84 segmen), `SNAP_SECONDS` 2, unggah 3 per browser per hari. Semua di `src/config.ts`.
- `DAILY_AUDIO_SECONDS_CAP` = 25000 (rahasia/variabel Cloudflare). Batas asli Groq (akun pemilik): 20 permintaan/menit, 2.000/hari, 7.200 detik audio/jam, 28.800 detik audio/hari. Gemini gratis: ±15 permintaan/menit, ±500/hari.
- Whisper mengarang kalimat bila ada musik latar. Itu sudah diperingatkan di UI.
- Cloudflare Rate Limiting tidak tersedia (tidak ada domain sendiri, hanya `pages.dev`).

## 4. Status sekarang
- **Selesai dan tayang:** inti aplikasi, UI baru mirip wireframe UTS (pemutar audio, pencarian transkrip, bubble AI Tutor, header langkah, kartu proses), perbaikan build Windows.
- **Disetujui pemilik, belum dibangun:** (1) indikator kuota harian `GET /api/quota` + peringatan sebelum unggah, (2) kartu belajar balik `POST /api/cards`. Rancangan: `docs/superpowers/specs/2026-12-01-quota-and-cards-design.md`. Rencana 5 tugas: `docs/superpowers/plans/2026-12-01-quota-and-cards.md` (rencana ini sudah dikirim ke pemilik; kalau pemilik sudah menyetujui, **kerjakan sesuai rencana itu**, bukan mulai ulang).
- **Tugas pemilik sendiri:** uji kelas kecil dengan 2-3 teman (catat di `docs/uji-kelas.md`), bagikan tautan + kode akses ke kelas, pantau kuota Groq/Gemini.
- **Perbaikan kecil yang ditunda dari tinjauan akhir (2026-12-02):** spasi/Markdown di teks kartu belum dibersihkan saat ekspor; `getQuota` menerima `capSeconds` 0; nilai KV rusak terbaca 0; label "Buat Kartu Belajar" tidak berubah saat sudah ada kartu (membuat ulang menghapus kemajuan); "Kartu 1 dari N" terulang setelah Ulangi; `/api/quota` belum `Cache-Control: no-store`.
- **Perbaikan kecil yang ditunda dari tinjauan layar masuk (2026-12-02):** kolom kode belum punya label aksesibel selain placeholder (dan `aria-invalid`/`aria-describedby` saat galat); "Memeriksa…" belum diumumkan ke pembaca layar; penjaga kirim-ganda memakai state (lebih kokoh dengan ref); pemeriksaan "tidak pasti" membuat indikator kuota tersembunyi sampai unggah pertama; cincin fokus dan kontras teks abu-abu bisa lebih kuat.
- **Perbaikan kecil yang ditunda dari tinjauan warna dan gerak (2026-12-03):** indikator mengetik bisa tersembunyi di bawah pada chat panjang; animasi `glow` (0,6 dtk) dan `blink` (berulang) melampaui pedoman 0,5 dtk; Poin Kunci/Kartu Belajar/kartu proses belum punya ikon; angkat 1 px saat hover menempel di layar sentuh.
- **Ide nanti (belum dipilih):** rekam lewat mikrofon, ekspor Obsidian dengan properti/tag, opsi memakai Groq untuk terjemahan demi privasi, beberapa perbaikan kecil yang ditunda (umpan balik tombol Salin, cincin fokus pada label berkas, slider saat jeda tidak menggeser sorotan, Batal belum membatalkan unggahan yang sedang berjalan, dsb.).

## Progres (diperbarui setiap tugas selesai)

> [!info] Cara membaca
> Sumber kebenaran urutan kerja: `docs/superpowers/plans/2026-12-01-quota-and-cards.md`. Centang di bawah = tugas sudah di-commit dan seluruh suite hijau. Pastikan juga lewat `git log --oneline`. Kalau sebuah tugas belum tercentang tetapi sebagian kodenya sudah ada, jalankan `npm test`, perbaiki yang gagal, lalu selesaikan tugas itu dari langkah pertama yang belum lulus.

Rencana: indikator kuota dan kartu belajar (menunggu persetujuan pemilik atas rencana; mulai hanya bila sudah disetujui)

- [x] Tugas 1: endpoint `/api/quota`, `getQuota`, `quotaView`, `quotaBlock`
- [x] Tugas 2: `QuotaBadge` dan peringatan sebelum unggah
- [x] Tugas 3: server kartu belajar (`guardCards`, `/api/cards`, `makeCards`)
- [x] Tugas 4: logika antrean dan `CardsPanel`
- [x] Tugas 5: simpan/ekspor kartu, README, tangkapan layar
- [x] Tinjauan akhir oleh peninjau terpisah dan perbaikannya
- [x] Deploy oleh pemilik (`npm run build` lalu `npx wrangler pages deploy dist`), setelah melihat tangkapan layar

Terakhir diperbarui: 2026-12-07, penyempurnaan terakhir (kuota, HP, saran, ringkasan, kartu ulang, Word/PDF, info masalah, mode gelap) sudah dibangun, 428 tes lulus, menunggu deploy dan umpan balik pemilik.

### Rencana kedua: layar masuk yang hidup (2026-12-02)
Rancangan: `docs/superpowers/specs/2026-12-02-access-screen-design.md`. Rencana: `docs/superpowers/plans/2026-12-02-access-screen.md`.

- [x] Tugas A1: pemeriksaan kode saat masuk (`checkCode`)
- [x] Tugas A2: tampilan dan gerak layar masuk (CSS, reduced-motion)
- [x] Tinjauan akhir layar masuk
- [x] Deploy oleh pemilik


### Rencana ketiga: warna layar utama dan gerak (2026-12-03)
Rancangan: `docs/superpowers/specs/2026-12-03-color-and-motion-design.md`. Rencana: `docs/superpowers/plans/2026-12-03-color-and-motion.md`. Pemilik memilih tetap sesuai wireframe (biru, tanpa ungu/gelap).

- [x] Tugas 1: warna layar utama (header gradasi, ikon kartu, kotak izin, tombol biru, kuota hijau)
- [x] Tugas 2: gerak (kartu muncul berurutan, indikator mengetik, kilau bilah proses, balik kartu, sorotan baris)
- [x] Tinjauan akhir oleh peninjau terpisah dan perbaikannya
- [ ] Deploy oleh pemilik

### Perbaikan chat terlalu ketat (2026-12-03, perubahan kecil, tanpa rancangan terpisah)
Keluhan pemilik: chat menjawab "tidak ada di materi" untuk "apa saja istilah teknis di materi" dan untuk tindak lanjut "benarkah?". Penyebab: prompt "HANYA dari transkrip" tanpa izin merangkum, dan chat tanpa ingatan. Perbaikan: prompt `buildChatPrompt` boleh merangkum/daftar istilah/menjelaskan sederhana (sumber tetap wajib, `guardAnswer` tidak diubah); `POST /api/chat` menerima `history` opsional (maks 3 tanya-jawab terakhir, jawaban dipotong 800 karakter, entri rusak diabaikan, dibungkus `<riwayat>` sebagai data); klien tidak mengirim jawaban "tidak ada di materi". Kualitas jawaban asli belum bisa diuji otomatis (butuh Gemini): pemilik menguji dengan dua pertanyaan yang sama setelah deploy.

- [x] Dibangun dan lulus 270 tes
- [ ] Deploy oleh pemilik

### Tanya Materi layar penuh (2026-12-03, perubahan kecil)
Rancangan: `docs/superpowers/specs/2026-12-03-chat-fullscreen-design.md`. Tombol "Perbesar" di panel Tanya Materi membuka chat yang sama sebagai dialog mengambang (fokus terkunci, Esc menutup, halaman belakang tidak bergulir, penuh di HP). Sisa permintaan pemilik **menunggu tinjauan pemilik atas hasil ini**: layar penuh untuk bagian hasil lain (transkrip, poin kunci, kartu belajar), logo bergambar yang mewakili judul proyek, header atas lebih menarik, dan buku panduan di dalam aplikasi (cara pakai + semua batasan: 30 menit, 60 MB, 3 unggahan/hari, kuota kelas, .mp3/.wav, jawaban hanya dari materi).

- [x] Dibangun dan lulus 276 tes
- [x] Jawaban chat tampil sebagai paragraf dan daftar (`src/lib/answer.ts`, tanpa HTML), prompt: tanpa sapaan, satu butir per baris, sebut asumsi (287 tes)
- [ ] Deploy oleh pemilik dan umpan balik

### Rencana keempat: buddy, panduan, layar penuh (2026-12-03)
Rancangan: `docs/superpowers/specs/2026-12-03-buddy-guide-fullscreen-design.md`. Rencana: `docs/superpowers/plans/2026-12-03-buddy-guide-fullscreen.md`. Pemilik memilih logo A (Bubble Buddy + headphone).

- [x] Tugas 1: hook dialog bersama `useDialog` + `PanelHead`; layar penuh untuk Transkrip, Poin Kunci, Kartu Belajar (dan Tanya Materi)
- [x] Tugas 2: logo buddy (`Logo.tsx`, berkedip dan naik-turun) dan header dengan tombol Panduan
- [x] Tugas 3: `GuideDialog` (cara pakai + batasan, angka dari `src/config.ts`), tautan "Panduan dan batasan" di layar masuk
- [ ] Tinjauan akhir oleh peninjau terpisah (belum; dilewati karena batas 5 jam, 299 tes lulus; periksa terutama dua dialog tidak bersamaan dan fokus)
- [ ] Deploy oleh pemilik dan umpan balik

### Rencana kelima: ketahanan (2026-12-04)
Rancangan: `docs/superpowers/specs/2026-12-04-robustness-design.md` (tanpa berkas rencana terpisah; tiga tugas berurutan, masing-masing satu commit).

- [x] Format .m4a dan .mp4 diterima (dekode di browser; server tetap hanya menerima WAV)
- [x] Lanjutkan transkripsi yang gagal dari potongan terakhir yang berhasil (`TranscribeState`, tombol "Lanjutkan dari potongan X dari N")
- [x] Cadangkan semua catatan / Pulihkan dari file (`buildBackup`, `parseBackup`, `restoreNotes`)
- [x] Tinjauan akhir oleh peninjau terpisah dan perbaikannya (resume tidak jalan tanpa centang izin, resume dilupakan saat membuka catatan/Batal, pemulihan membangun ulang kartu/poin dan membatasi ukuran), 327 tes
- [ ] Deploy oleh pemilik

Perbaikan kecil yang ditunda dari tinjauan ini: tombol lanjutkan tetap muncul untuk galat yang tidak akan berhasil diulang (kuota harian 429, potongan terlalu besar 413) dan setelah 401; memilih berkas yang ditolak menghapus resume yang tertunda; `restoreNotes` melempar galat bila data tersimpan berisi `null`; `idx` ganda/negatif dan `end < start` pada cadangan diterima; pemulihan kosong berbunyi "Memulihkan 0 catatan"; tes .m4a/.mp4 memakai byte WAV (Chromium Playwright tanpa AAC, uji dengan rekaman HP asli); mp4 Zoom sering >60 MB; pesan galat dekode masih menyebut mp3/wav; fokus jatuh ke body setelah tombol lanjutkan hilang; pesan cadangan belum pasti diumumkan pembaca layar.

### Rencana keenam: penyempurnaan (2026-12-05 sampai 2026-12-07)
Rancangan: `docs/superpowers/specs/2026-12-05-polish-design.md` (tanpa berkas rencana; satu commit per butir; rentang commit `855c147..HEAD`).

- [x] Pesan kuota habis menyebut kapan kuota kembali (00.00 WIB, `resetHint` di `src/lib/limits.ts`, tidak bergantung zona waktu perangkat) dan menyarankan membuka catatan tersimpan; pesan batas unggah harian per browser memakai petunjuk yang sama
- [x] Tampilan transkrip di HP (≤640 px): waktu, Inggris, Indonesia ditumpuk, tanpa gulir samping
- [x] Pertanyaan saran (chip) di Tanya Materi saat obrolan masih kosong
- [x] Ringkasan per bagian: `POST /api/sections`, `guardSections` (judul ≤80, ringkasan ≤200, menit dipaku ke awal kalimat nyata, maks 8), `SectionsPanel`, lompat ke menit
- [x] Kartu belajar mengingat yang salah: `Card.misses` (1..99), kartu paling sering "Ulangi" muncul dulu, skor "N dari M paham di percobaan pertama", hitungan disimpan ke catatan (`saveCardMisses`) dan ikut tersimpan bila kuliah baru disimpan
- [x] Ekspor Word (`.doc` berisi HTML) dan PDF (dialog cetak browser lewat iframe tersembunyi), `src/lib/exportDoc.ts`, semua teks kuliah di-escape; ringkasan bagian ikut ekspor (Markdown, Word, PDF) hanya untuk kuliah yang sedang tampil
- [x] "Salin info masalah" di Panduan (`src/lib/report.ts`): versi build (`__BUILD_DATE__` dari `build.mjs`), waktu WIB, browser, ukuran layar, tahap, pesan galat yang sedang tampil; tanpa kode akses dan tanpa isi kuliah
- [x] Mode gelap: `data-theme` di `<html>`, skrip kecil di `index.html` supaya tidak berkedip, mengikuti pengaturan perangkat sampai pemilik memilih, pilihan disimpan di `englecture:theme` (aman bila penyimpanan diblokir), tombol "Mode gelap" di header dan layar masuk; pindai kontras otomatis (semua teks ≥4,5:1, tanpa panel berlatar terang) di semua panel, Panduan, dan chat layar penuh
- [x] Pemeriksaan akhir (lihat catatan jujur di bawah), 428 tes lulus
- [ ] Deploy oleh pemilik dan umpan balik

**Catatan jujur tentang tinjauan akhir:** peninjau terpisah (subagen) gagal dijalankan 4 kali karena batas 5 jam. Sesuai instruksi pemilik tidak diulang lagi; diganti pemeriksaan mandiri yang tidak setara dengan mata baru: (1) tinjauan sendiri atas diff menemukan dan memperbaiki 4 hal (daftar catatan tersimpan tidak segar setelah hitungan kartu disimpan; teks ringkasan yang melebihi batas dibuang sehingga hasil bisa kosong, kini dipotong dan jawaban yang semuanya tak terpakai menjadi galat 502; pesan batas unggah belum memuat jam reset; satu tes bergantung jeda tetap), masing-masing dengan tes yang diuji gagal dulu; (2) perbandingan computed style 180 elemen antara build lama (`855c147`) dan build sekarang di mode terang: hanya perubahan yang disengaja (teks abu `--muted` dari `#6b7280` ke `#5f6877` agar kontras ≥4,5:1, teks tombol/isian dari hitam bawaan browser ke `#1f2937`, isian eksplisit putih); (3) probe langsung `saveCardMisses` (kartu rusak di tengah, id usang, penyimpanan korup, nilai ekstrem) dan `resetHint` (batas 23.59/00.00 WIB di 4 zona waktu perangkat); (4) seluruh tes UI dijalankan dua kali berturut-turut (168/168 dan 168/168). Bila ingin mata baru: minta sesi baru meninjau `git diff 855c147..HEAD` dengan fokus pada daftar di atas.

Keputusan yang saya ambil (dengan biaya bila salah):
- Label tombol kartu tetap "Sudah paham" / "Ulangi" (rancangan menyebut "Belum paham"): tes dan kebiasaan pengguna sudah memakai label lama; hanya teks, mudah diganti.
- Kelompok chip saran berlabel "Saran untuk bertanya" (bukan "Pertanyaan saran") karena label lama bertabrakan dengan `getByLabel("Pertanyaan")` di tes lama; hanya label aksesibilitas.
- Teks pesan kuota habis berubah (tes `tests/ui-logic.test.ts` yang mengunci teks lama diubah sengaja); biaya bila salah: sekadar teks.
- Ringkasan per bagian tidak disimpan di catatan (hanya tampil dan ikut ekspor bila sedang di layar); biaya: ringkasan hilang saat kuliah ditutup, buat ulang memakai kuota Gemini.
- Word/PDF hanya dari kuliah yang sedang tampil, bukan dari tiap catatan tersimpan (itu tetap Markdown); biaya: membuka catatan dulu.
- `--muted` mode terang digelapkan sedikit (satu-satunya perubahan warna mode terang yang terlihat).

Perbaikan kecil yang ditunda dari batch ini: dua tab membuka catatan yang sama, hitungan "Ulangi" tab yang terakhir menyimpan menimpa tab lain (bisa digabung dengan nilai terbesar); PDF lewat iframe cetak belum diuji di Safari iOS (tes hanya Chromium); file `.doc` berisi HTML bisa tampil dengan peringatan "Protected View" di Word dan tata letaknya bisa berbeda dari `.docx` asli; nama berkas Word dengan nama khusus Windows (mis. `CON`) bergantung pada penyaring browser; blok `prefers-reduced-motion` bukan aturan terakhir di `styles.css` (dua aturan `.resume`/`.backup` setelahnya, tidak beranimasi); versi build memakai jam UTC saat `npm run build`, tidak otomatis naik bila tidak dibangun ulang; kualitas ringkasan per bagian dan jawaban chat dari Gemini asli belum bisa diuji otomatis.

Sengaja ditunda: halaman status kuota untuk pemilik (butuh rahasia pemilik terpisah dan penghitung pemakaian baru di KV, lebih berisiko daripada manfaatnya sekarang).

Cara deploy batch ini (laptop pemilik): ekstrak zip ke folder baru, salin `wrangler.toml` asli (berisi ID KV asli) menimpa yang di zip, `npm install`, `npm run build`, `npx wrangler pages deploy dist`. Setelah deploy, uji di HP asli: unggah rekaman `.m4a`, coba tombol "Mode gelap", "Simpan sebagai Word" dan "Simpan sebagai PDF", "Salin info masalah", serta "Buat Ringkasan Per Bagian".

## 5. Cara menjalankan dan menguji
```
npm install
npm test            # seluruh suite (tsx --test tests/*.test.ts), 428 tes lulus saat ini
npx tsx --test tests/ui.test.ts   # tes UI dengan Playwright
npm run build       # membangun dist/
npx wrangler pages deploy dist    # tayang
```
- Tes memakai `node:test`; berkas tes mengimpor `{ describe, it, expect } from "vitest"` lewat shim `tests/_vitest-shim.ts`. Tes UI memakai Playwright + `node:assert`, API dipalsukan lewat `page.route`.
- Gaya kerja yang dipakai: **tulis tes yang gagal dulu (TDD)**, jalankan, lihat gagal, baru implementasi, jalankan sampai lulus, jalankan seluruh suite, commit kecil.
- Di wrangler, "Uploaded 0 files" berarti isi build sama persis dengan sebelumnya (bukan galat).

## 6. Jebakan yang pernah terjadi
- Windows: `npm run build` dulu diam-diam tidak membangun apa pun karena pemeriksaan jalur di `build.mjs`. Sudah diperbaiki (ada tesnya). Bila deploy terasa "tidak berubah", periksa itu dulu.
- Salin berkas ke laptop pemilik dengan menimpa isi folder, bukan membuat subfolder baru. `wrangler.toml` di laptop pemilik berisi ID KV asli: **jangan ditimpa** dengan versi di repo (yang berisi `GANTI_DENGAN_ID_KV`).
- Pesan galat server dan teks UI berbahasa Indonesia; pertahankan.

## 7. Aturan kerja dengan pemilik
- Pemilik tidak perlu dibanjiri istilah teknis. Tunjukkan hasil nyata (tangkapan layar laptop dan HP) sebelum deploy.
- Jangan deploy atau mengubah rahasia tanpa persetujuan. Jangan meminta pemilik menempelkan kunci API di chat.
- Setiap perubahan fitur: rancangan singkat -> persetujuan pemilik -> tes -> kode -> verifikasi.

## 8. Peta berkas
| Lokasi | Isi |
|---|---|
| `functions/api/` | endpoint server; `_shared.ts` (akses, KV, Gemini), `_guards.ts` (penjaga keluaran model), `_prompts.ts` |
| `src/App.tsx` | state utama dan alur unggah/terjemah/chat |
| `src/components/` | komponen UI (AudioPlayer, TranscriptView, ChatPanel, KeyPoints, UploadPanel, ...) |
| `src/lib/` | logika murni (api, audio, clean, storage, ui, limits, glossary, cards, answer, exportDoc, report, theme, useTheme, useDialog) |
| `tests/` | semua tes |
| `docs/` | `spike-results.md` (hasil uji dan batas), `uji-kelas.md`, `superpowers/specs` (rancangan), `superpowers/plans` (rencana) |
