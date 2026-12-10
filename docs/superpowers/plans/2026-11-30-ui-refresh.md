# Penyegaran Tampilan EngLecture Buddy — Rencana Implementasi

> **Untuk pekerja agentik:** WAJIB gunakan superpowers:subagent-driven-development (disarankan) atau superpowers:executing-plans untuk mengerjakan rencana ini per tugas. Langkah memakai kotak centang (`- [ ]`).

**Tujuan:** Mengubah tampilan agar mengikuti wireframe UTS (layar unggah dan layar tiga kolom) dan menambah pemutar audio lokal serta pencarian transkrip, tanpa mengubah logika server.

**Arsitektur:** Semua perubahan di `src/` (React + TypeScript + CSS biasa, bundel esbuild). Logika murni (tahap, pencarian, ukuran berkas) di `src/lib/ui.ts` agar bisa diuji dengan node:test. Komponen baru: `Header`, `Dropzone`, `ProcessCard`, `AudioPlayer`. Pemutar memakai `URL.createObjectURL(file)` di browser; server tidak disentuh.

**Tumpukan teknologi:** React 18, TypeScript, esbuild, node:test + Playwright (sudah ada). **Tanpa dependensi baru, tanpa font eksternal.**

**Spec:** `docs/superpowers/specs/2026-11-30-ui-refresh-design.md`

## Batasan Global

- Tidak ada dependensi baru; tidak ada font, skrip, atau gambar dari luar; ikon berupa SVG inline.
- Semua teks antarmuka dalam bahasa Indonesia. Bilah langkah: `1 Transkripsi › 2 Terjemahan › 3 Tanya Materi`.
- Tidak ada klaim palsu: dilarang menulis "AES-256", "GPT", "GPU", "kuota mingguan", "60 menit", "100 MB". Angka batas diambil dari `src/config.ts` (`MAX_AUDIO_SECONDS`, `MAX_FILE_BYTES`).
- Rekaman tidak pernah dikirim ke mana pun selain alur transkripsi yang ada, dan tidak disimpan. Pemutar hanya memakai blob lokal.
- `data-testid` yang ada dipertahankan: `file-input`, `panel-input`, `panel-transcript`, `panel-chat`, `panel-saved`. Unggah tetap dinonaktifkan sampai kotak persetujuan dicentang, dan memilih berkas tetap langsung memulai proses.
- Bilah "Konfirmasi dan Simpan Catatan" tetap tampil dan tidak melayang di HP.
- 117 tes yang ada tetap hijau; perubahan pada tes lama hanya bila selektor atau teksnya sengaja berubah, dan dicatat di ledger sebagai `Ruling:`.

## Fokus Tinjauan

Kondisi yang paling mungkin menggigit pengguna dan tidak tercakup tes lama (tiap baris punya tes di tugas pemiliknya):

1. **Kebocoran/pemakaian ulang URL audio:** memilih berkas kedua atau menekan Batal harus melepas URL lama dan mereset pemutar (Task 2).
2. **Loncat saat tidak ada audio** (catatan tersimpan dibuka): chip dan lencana menit tetap menyorot/menggulir baris dan tidak melempar galat (Task 2).
3. **Pencarian dengan karakter khusus** (`array[0]`, `C++`, `(`): harus literal, tidak melempar galat, dan kosong berarti semua baris tampil (Tugas 1, 5).
4. **Layar HP 390 px:** tanpa gulir horizontal halaman, bilah konfirmasi tidak menutupi kolom chat, area unggah dapat ditekan (Task 5).
5. **Seret-lepas berkas bukan audio** atau tanpa persetujuan: pesan format dalam bahasa Indonesia, dan tidak memulai proses (Task 4).
6. **Tombol Salin saat Clipboard API tidak tersedia** (HTTP, peramban lama): tidak melempar galat (Task 5).

---

### Task 1: Logika murni tampilan

**Berkas:**
- Buat: `src/lib/ui.ts`
- Uji: `tests/ui-logic.test.ts`

**Antarmuka:**
- Menghasilkan (dipakai tugas lain):
  - `type Phase = "idle" | "read" | "transcribe" | "translate"`
  - `currentStep(phase: Phase, segments: Segment[] | null): 1 | 2 | 3` — `read`/`transcribe`/`idle` tanpa transkrip → 1; `translate` → 2; ada transkrip dan semua segmen tidak `unclear` sudah punya `idn` → 3; ada transkrip tetapi ada `idn === null` pada segmen tidak `unclear` dan fase bukan `translate` → 2.
  - `processStages(phase: Phase): { label: string; state: "done" | "active" | "queued" }[]` — tepat tiga baris berlabel `"Membaca audio"`, `"Mengubah suara menjadi teks"`, `"Menerjemahkan"`. `read` → [active, queued, queued]; `transcribe` → [done, active, queued]; `translate` → [done, done, active]; `idle` → semua `queued`.
  - `filterSegments(segments: Segment[], query: string): Segment[]` — pencarian literal, tidak peka huruf besar-kecil, pada `en` dan `idn`; `query` kosong/spasi → semua segmen; segmen `unclear` tidak cocok kecuali kueri kosong.
  - `formatSize(bytes: number): string` — `"42,8 MB"` untuk ≥ 1 MB (satu desimal, koma desimal Indonesia), `"512 KB"` untuk lebih kecil.
  - `activeSegmentIdx(segments: Segment[], seconds: number): number | null` — idx segmen terakhir dengan `start <= seconds`; `null` bila `segments` kosong; `seconds` sebelum segmen pertama → idx segmen pertama.
- Memakai: `Segment` dari `src/lib/types.ts`.

- [ ] **Langkah 1: Tulis tes yang gagal** di `tests/ui-logic.test.ts`: `currentStep` (empat kasus di atas), `processStages` (empat fase, tepat tiga baris, label persis), `filterSegments` (literal untuk `"array[0]"` dan `"C++"` pada segmen berteks itu, tidak peka huruf besar-kecil, mencocokkan terjemahan, kueri `"  "` mengembalikan semua, segmen `unclear` tersaring), `formatSize(44_870_000)` bernilai `"42,8 MB"` dan `formatSize(512*1024)` bernilai `"512 KB"`, `activeSegmentIdx` (tiga kasus).
- [ ] **Langkah 2: Jalankan dan pastikan gagal.** Jalankan: `node --import tsx --test tests/ui-logic.test.ts` (atau perintah `npm test` bila skrip menjalankan semua). Diharapkan: GAGAL karena `src/lib/ui.ts` belum ada.
- [ ] **Langkah 3: Implementasikan** semua fungsi di atas di `src/lib/ui.ts`. Pencarian memakai `String.prototype.includes` pada teks huruf kecil (bukan RegExp) agar karakter khusus aman.
- [ ] **Langkah 4: Jalankan tes dan pastikan lolos.** Diharapkan: semua lolos, dan seluruh suite (`npm test`) tetap hijau.
- [ ] **Langkah 5: Commit**

```bash
git add src/lib/ui.ts tests/ui-logic.test.ts
git commit -m "feat(ui): pure helpers for step, process stages, search, size, active segment"
```

---

### Task 2: Pemutar audio lokal dan sinkronisasi

**Berkas:**
- Buat: `src/components/AudioPlayer.tsx`
- Ubah: `src/App.tsx` (state `audioUrl`, `phase`; pelepasan URL; `jump` memutar), `src/components/TranscriptView.tsx` (lencana menit dapat ditekan lewat prop `onSeek`)
- Uji: `tests/ui.test.ts` (tes baru)

**Antarmuka:**
- Memakai (Task 1): `Phase`, `activeSegmentIdx`.
- Menghasilkan:
  - `AudioPlayer(p: { src: string; seekTo: { sec: number; nonce: number } | null; onTime: (sec: number) => void })` — elemen `<audio>` tersembunyi dengan `data-testid="audio"`; tombol berlabel `aria-label`: `"Putar"`/`"Jeda"`, `"Mundur 10 detik"`, `"Maju 10 detik"`; tombol kecepatan `"0,75x"`, `"1x"`, `"1,25x"`, `"1,5x"` (yang aktif `aria-pressed="true"`, mengatur `playbackRate`); bilah progres `<input type="range" aria-label="Posisi audio">`. Saat `seekTo` berubah (nonce baru), set `currentTime = sec` lalu `play()`; kegagalan `play()` ditelan.
  - Di `App`: `audioUrl` dibuat dengan `URL.createObjectURL(file)` setelah validasi berhasil, dilepas (`revokeObjectURL`) saat berkas baru dipilih, saat `Batal`, dan saat komponen dilepas. Pada catatan yang dibuka dari "Catatan Anda", `audioUrl = null`.
  - `TranscriptView` menerima prop baru `onSeek: (sec: number) => void`; lencana menit menjadi tombol `aria-label="Putar dari menit mm:ss"`.
  - `jump(sec)` tetap menyorot dan menggulir baris seperti sekarang, dan bila `audioUrl` ada juga mengatur `seekTo`.
  - Baris yang sedang diputar disorot lewat `activeSegmentIdx(segments, sec)` dari `onTime`, hanya saat audio sedang diputar.

- [ ] **Langkah 1: Tulis tes Playwright yang gagal** di `tests/ui.test.ts`:
  - `"menekan lencana menit memutar audio di detik itu"`: setelah unggah, tekan `"Putar dari menit 02:15"`, lalu `assert` `audio.currentTime` mendekati 135 (karena WAV uji hanya 3 detik, dipakai `page.evaluate` untuk membaca `currentTime` setelah `seeked`; bila durasi lebih pendek dari 135, tes memverifikasi bahwa `currentTime` dibatasi ke durasi dan tidak melempar galat). Tambahkan juga kasus tegas: `audio.currentTime` diatur lewat `seekTo` saat durasi cukup (gunakan WAV 3 detik dan segmen mock pada detik 1 → `currentTime ≈ 1`).
  - `"tombol kecepatan mengatur playbackRate"`: tekan `"1,5x"` → `audio.playbackRate === 1.5` dan `aria-pressed="true"` pada tombol itu.
  - `"memilih berkas kedua melepas URL lama"`: pantau `URL.revokeObjectURL` lewat `page.addInitScript` yang membungkusnya dan menghitung panggilan; setelah dua unggahan, `assert` bahwa blob pertama pernah dilepas.
  - `"Batal melepas audio dan pemutar hilang"`.
  - `"catatan tersimpan dibuka tanpa pemutar, dan menekan chip sumber tidak melempar galat"`: simpan catatan, muat ulang, buka, `assert` `[data-testid=audio]` tidak ada dan keterangan `"Audio tidak tersimpan; hanya teks."` tampil.
- [ ] **Langkah 2: Jalankan dan pastikan gagal.** Jalankan: `node --import tsx --test tests/ui.test.ts`. Diharapkan: GAGAL (elemen `audio` dan tombol belum ada).
- [ ] **Langkah 3: Implementasikan** `AudioPlayer` dan perubahan `App`/`TranscriptView` sesuai antarmuka. Pemutar di kolom kiri di bawah panel input hanya bila `audioUrl` ada; bila `audioUrl` null dan ada transkrip, tampilkan keterangan di tempat yang sama.
- [ ] **Langkah 4: Jalankan tes baru dan seluruh suite.** Diharapkan: semua lolos; bila tes lama bergantung pada teks lama, perbarui dan catat `Ruling:` di ledger.
- [ ] **Langkah 5: Commit**

```bash
git add src tests
git commit -m "feat(ui): local audio player synced with transcript"
```

---

### Task 3: Header, langkah, kartu sesi, footer, dan gaya dasar

**Berkas:**
- Buat: `src/components/Header.tsx`
- Ubah: `src/App.tsx`, `src/styles.css`
- Uji: `tests/ui.test.ts`

**Antarmuka:**
- Memakai (Task 1): `currentStep`, `Phase`.
- Menghasilkan:
  - `Header(p: { step: 1 | 2 | 3 })` — logo SVG inline, teks `"EngLecture Buddy"`, tiga langkah `"1 Transkripsi"`, `"2 Terjemahan"`, `"3 Tanya Materi"`; langkah aktif punya `aria-current="step"`.
  - Kartu sesi (di `App`) setelah ada transkrip: judul = nama berkas tanpa ekstensi, durasi (`formatMinute` dari akhir segmen terakhir), jumlah segmen, tombol `"Ekspor Catatan"` (memakai `download` yang ada).
  - Footer: `"Suara diproses Groq, teks oleh Google. Rekaman tidak disimpan di server."`
  - Palet di `:root`: `--accent: #2563eb`, latar `#f5f7fb`, kartu putih berradius 14 px, label kecil memakai `ui-monospace`.

- [ ] **Langkah 1: Tulis tes yang gagal:** `"bilah langkah menunjukkan langkah 3 setelah terjemahan selesai"` (elemen `[aria-current=step]` berisi `"3 Tanya Materi"`), `"langkah 1 aktif sebelum ada transkrip"`, `"footer tidak memuat klaim yang tidak benar"` (teks halaman tidak mengandung `AES`, `GPT`, `GPU`, `kuota mingguan` tanpa peduli huruf besar-kecil), `"kartu sesi menampilkan nama berkas dan tombol Ekspor Catatan"`.
- [ ] **Langkah 2: Jalankan dan pastikan gagal.** Diharapkan: GAGAL karena `Header` belum ada.
- [ ] **Langkah 3: Implementasikan** `Header`, kartu sesi, footer, dan gaya dasar; atur `phase` di `onFile`/`translate` pada `App` (`read` saat "Membaca audio…", `transcribe` saat memproses potongan, `translate` saat menerjemahkan, `idle` selesai).
- [ ] **Langkah 4: Jalankan tes baru dan seluruh suite.** Diharapkan: lolos.
- [ ] **Langkah 5: Commit**

```bash
git add src tests
git commit -m "feat(ui): branded header with live step bar, session card, honest footer"
```

---

### Task 4: Layar unggah (Dropzone, kartu tips, kartu info, kartu proses)

**Berkas:**
- Buat: `src/components/Dropzone.tsx`, `src/components/ProcessCard.tsx`
- Ubah: `src/components/UploadPanel.tsx`, `src/App.tsx`, `src/styles.css`
- Uji: `tests/ui.test.ts`

**Antarmuka:**
- Memakai (Task 1): `processStages`, `formatSize`, `Phase`.
- Menghasilkan:
  - `Dropzone(p: { disabled: boolean; onFile: (f: File) => void })` — area seret-dan-lepas besar berisi `<input type="file" data-testid="file-input" accept=".mp3,.wav">` dan tombol `"Pilih Berkas dari Komputer"`; teks `"Format .mp3/.wav, maks. {MAX_AUDIO_SECONDS/60} menit dan 60 MB"` dengan angka dari `src/config.ts`. Menjatuhkan berkas saat `disabled` tidak memanggil `onFile`.
  - `ProcessCard(p: { phase: Phase; progress: { done: number; total: number } | null })` — judul `"Memproses audio…"`, bilah progres, tiga baris dari `processStages` dengan ikon status.
  - `UploadPanel` mempertahankan `ConsentCheck` dan isian "Istilah tambahan"; menambah kartu info berkas (`nama`, `formatSize`, durasi) setelah berkas dipilih; kartu `"Tips Rekaman"` dengan tiga tips (mikrofon dekat dosen, tanpa musik latar, isi istilah tambahan) dan catatan privasi yang benar.
  - Pada layar tanpa transkrip, `SavedNotes` ditampilkan sebagai `"Sesi Terbaru"` di kolom samping.
  - Pesan format salah untuk berkas bukan `.mp3/.wav` yang dijatuhkan: `"Format harus .mp3 atau .wav."` (dari `validateFile`).

- [ ] **Langkah 1: Tulis tes yang gagal:** `"menjatuhkan berkas .txt menampilkan pesan format dan tidak memanggil /api/transcribe"`; `"menjatuhkan berkas audio sebelum persetujuan dicentang tidak memulai proses"`; `"kartu proses menampilkan tiga status berlabel persis"` (tahan `/api/transcribe` agar kartu terlihat); `"kartu info berkas menampilkan nama dan ukuran"`; `"tips rekaman menyebut tanpa musik latar"`; `"input file tetap data-testid=file-input dan nonaktif tanpa persetujuan"`.
- [ ] **Langkah 2: Jalankan dan pastikan gagal.**
- [ ] **Langkah 3: Implementasikan** komponen dan penyambungan. Pemrosesan tetap dimulai langsung oleh `onFile` yang ada; `progress` diturunkan dari status "Memproses audio… d/t" (simpan `d` dan `t` sebagai state, bukan mengurai string).
- [ ] **Langkah 4: Jalankan tes baru dan seluruh suite.** Perbarui tes lama yang memakai `label.upload` bila ada, dan catat `Ruling:`.
- [ ] **Langkah 5: Commit**

```bash
git add src tests
git commit -m "feat(ui): wireframe upload screen with dropzone, tips, file info and process card"
```

---

### Task 5: Layar hasil (transkrip, pencarian, chat, Poin Kunci) dan responsif

**Berkas:**
- Ubah: `src/components/TranscriptView.tsx`, `src/components/ChatPanel.tsx`, `src/components/KeyPoints.tsx`, `src/components/ConfirmBar.tsx`, `src/styles.css`
- Uji: `tests/ui.test.ts`

**Antarmuka:**
- Memakai (Task 1): `filterSegments`.
- Menghasilkan:
  - `TranscriptView` mendapat kotak cari `<input type="search" placeholder="Cari istilah teknis…" aria-label="Cari di transkrip">`; baris disaring lewat `filterSegments`; bila tidak ada yang cocok tampil `"Tidak ada yang cocok."`. Lencana menit bergaya `[mm:ss]`; ikon edit `✎` dipertahankan dengan `aria-label` lama `Edit terjemahan {idx}`.
  - `ChatPanel`: gelembung pengguna berlabel `"Anda"`, gelembung asisten berlabel `"AI Tutor"` dengan tombol `"Salin"` (menyalin ke clipboard; bila `navigator.clipboard` tidak ada atau menolak, tidak melempar galat dan tombol tetap ada); chip `Sumber: menit mm:ss` dipertahankan; kolom `Tulis pertanyaan...` dan `Kirim` dipertahankan.
  - `KeyPoints`: tombol `"Buat Poin Kunci"` dipertahankan; tiap poin ditampilkan sebagai butir bernomor dengan chip `menit mm:ss`.
  - CSS responsif: pada ≤ 800 px satu kolom (urutan input, transkrip, chat); tanpa gulir horizontal halaman pada 390 px; `ConfirmBar` tidak melayang di HP.

- [ ] **Langkah 1: Tulis tes yang gagal:** `"mengetik di kotak cari menyaring baris, dan karakter khusus array[0] tidak melempar galat"`; `"kueri kosong menampilkan semua baris"`; `"gelembung asisten berlabel AI Tutor dan memiliki tombol Salin"`; `"tombol Salin tidak melempar galat saat navigator.clipboard tidak ada"` (hapus `navigator.clipboard` lewat `addInitScript`); `"390 px: lebar dokumen tidak melebihi lebar layar (tanpa gulir horizontal)"` (`document.documentElement.scrollWidth <= innerWidth`); `"390 px: kolom chat tidak tertutup bilah konfirmasi"` (posisi bilah konfirmasi tidak `fixed`/`sticky`).
- [ ] **Langkah 2: Jalankan dan pastikan gagal.**
- [ ] **Langkah 3: Implementasikan** perubahan komponen dan CSS. Dua tes tata letak lama (samping-menyamping di 1280 px, bertumpuk di 390 px) harus tetap lolos tanpa diubah.
- [ ] **Langkah 4: Jalankan tes baru dan seluruh suite.** Diharapkan: semua hijau.
- [ ] **Langkah 5: Commit**

```bash
git add src tests
git commit -m "feat(ui): wireframe result screen with search, AI Tutor bubbles and responsive layout"
```

---

### Task 6: Tangkapan layar, dokumentasi, dan serah-terima

**Berkas:**
- Buat: skrip sementara di folder scratchpad (bukan di repo) untuk tangkapan layar
- Ubah: `README.md` (satu paragraf: tampilan baru, pemutar hanya selama sesi)

- [ ] **Langkah 1: Bangun dan ambil tangkapan layar** dengan Playwright (build lalu server statis seperti di `tests/ui.test.ts`, respons API dipalsukan): `unggah-laptop.png` (1440 px, layar unggah), `hasil-laptop.png` (1440 px, hasil dengan pemutar, chat, dan Poin Kunci terisi), `unggah-hp.png` dan `hasil-hp.png` (390 px). Gunakan `deviceScaleFactor: 2`.
- [ ] **Langkah 2: Periksa tangkapan layar sendiri** (buka gambarnya): tidak ada teks terpotong, tidak ada tumpang tindih, tidak ada klaim palsu.
- [ ] **Langkah 3: Jalankan seluruh suite** (`npm test`) dan pastikan hijau; catat jumlah tes.
- [ ] **Langkah 4: Perbarui README**, lalu commit.

```bash
git add README.md
git commit -m "docs: note new UI and session-only audio player"
```

- [ ] **Langkah 5: Kirim keempat tangkapan layar ke pemilik** dan **berhenti sebelum deploy**; deploy menunggu persetujuan pemilik atas tampilannya.
