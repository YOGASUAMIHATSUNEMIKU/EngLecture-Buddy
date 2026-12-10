# Indikator Kuota dan Kartu Belajar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tampilkan perkiraan sisa kuota audio harian kelas (dengan peringatan sebelum unggah) dan tambahkan kartu belajar balik yang dibuat dari transkrip.

**Architecture:** Dua fitur terpisah di atas arsitektur yang ada. Kuota: `GET /api/quota` membaca kunci KV `budget:<hari Jakarta>` yang sama dengan `consumeBudget`; klien menampilkan `QuotaBadge` dan memeriksa durasi sebelum unggah. Kartu: `POST /api/cards` meniru `/api/keypoints` (Gemini + penjaga `guardCards` yang membuang kartu tak bersumber); klien memegang antrean belajar di memori dan menyimpan kartu opsional bersama catatan.

**Tech Stack:** React 19 + TypeScript (esbuild), Cloudflare Pages Functions, KV `BUDGET`, Gemini. Tes: `npx tsx --test` (node:test, shim `vitest`; UI dengan Playwright + node:assert). Tanpa pustaka baru.

**Spec:** `docs/superpowers/specs/2026-12-01-quota-and-cards-design.md`

## Global Constraints

- Tanpa dependensi, layanan, atau penyimpanan server baru. Server tidak menyimpan apa pun. Transkripsi dan terjemahan tidak diubah.
- Teks antarmuka bahasa Indonesia, persis seperti tertulis di tiap tugas. Istilah glosarium tetap bahasa Inggris.
- Kuota: angka selalu berlabel "perkiraan, seluruh kelas" dan menyebut "Groq juga memiliki batas per jam." Bila kuota tidak diketahui, indikator disembunyikan dan unggahan tidak diblokir (server penentu akhir).
- Kartu: hanya dari transkrip; menit sumber harus awal kalimat nyata dalam `SNAP_SECONDS` (2 detik); `front` maks 120 karakter, `back` maks 300; maksimal 10 kartu; satu permintaan Gemini per pembuatan.
- Status paham tidak disimpan. `cards?: Card[]` opsional pada `Note`; catatan lama tetap terbuka.
- 156 tes yang ada tetap hijau. Perintah suite penuh: `npm test`. Berkas tunggal: `npx tsx --test tests/<berkas>.test.ts`. Windows-aman (tanpa skrip khusus shell).
- Setiap pesan commit diakhiri dua baris persis:
  `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` dan
  `Claude-Session: https://claude.ai/code/session_013Wk3nvdmVtGAwUyabYzQcQ`
- Nama komponen/kelas CSS selain yang disebut, dan teks galat tambahan, adalah pilihan pembangun.

## Review Focus

1. `DAILY_AUDIO_SECONDS_CAP` kosong, "abc", "0" atau negatif, dan pemakaian melebihi cap (KV tidak atomik): tidak boleh ada pembagian dengan nol, NaN, atau angka negatif. Cap tidak valid → `{available:false}`; sisa dijepit ke 0. (Tugas 1)
2. `/api/quota` membalas sesuatu yang bukan JSON yang diharapkan (404 statis, HTML, 401, jaringan putus, kolom hilang): indikator hilang, unggahan tetap berjalan. (Tugas 1 dan 2)
3. Model mengembalikan kartu ganda berbeda huruf besar-kecil, terlalu panjang, menit karangan, bukan larik, atau lebih dari 10: hanya yang bersih lolos; nol kartu tetap 200. (Tugas 3)
4. Catatan tersimpan tanpa `cards`, dengan `cards` bukan larik, atau dengan butir cacat: terbuka normal tanpa galat. (Tugas 4 `sanitizeCards`, Tugas 5)
5. Kartu lama tidak boleh terbawa ke kuliah baru: unggah baru, Batal, buka catatan lain, dan "Buat Kartu Belajar" ulang semuanya mengatur ulang kartu dan kemajuan; klik ganda saat berjalan hanya satu permintaan. Teks kartu panjang tidak membuat halaman bergulir mendatar di 390 px. (Tugas 4 dan 5)

---

### Task 1: Endpoint kuota, klien, dan logika tampilan

**Files:**
- Create: `functions/api/quota.ts`, `tests/quota.test.ts`
- Modify: `functions/api/_shared.ts`, `src/lib/types.ts`, `src/lib/api.ts`, `src/lib/ui.ts`, `tests/ui-logic.test.ts`

**Interfaces:**
- Consumes: `checkAccess`, `jsonResponse`, `Env` dari `_shared.ts`; `jakartaDay` dari `src/lib/limits.ts` (lewat `budgetKey` yang sudah ada).
- Produces:
  - `readBudgetUsed(env: Env, now?: Date): Promise<number>` di `_shared.ts` (membaca kunci `budget:<hari Jakarta>`; kunci kosong = 0; **melempar** bila KV galat atau `env.BUDGET` tidak ada).
  - `onRequestGet({ request, env }): Promise<Response>` di `quota.ts` → `{available:true,capSeconds,usedSeconds,remainingSeconds}` atau `{available:false}` (status 200), 401 tanpa kode akses.
  - `type Quota = { capSeconds: number; usedSeconds: number; remainingSeconds: number }` di `types.ts`.
  - `getQuota(accessCode: string): Promise<Quota | null>` di `api.ts` (tidak pernah melempar).
  - `quotaView(q: Quota): { percentUsed: number; minutesLeft: number; capMinutes: number; level: "ok" | "low" | "empty" }` dan `quotaBlock(q: Quota | null, durationSeconds: number): string | null` di `ui.ts`.

- [ ] **Step 1: Tulis tes yang gagal.** `tests/quota.test.ts` (pola `tests/chat.test.ts`, helper `makeEnv`, `fakeKV`, `withFetch`, `json`). Permintaan GET dengan header `x-access-code: kelas-d`. Kunci KV diisi lewat `` `budget:${jakartaDay(new Date())}` ``. Kasus endpoint:
  - tanpa header dan dengan kode salah → status 401;
  - cap "25000", kunci kosong → `{available:true,capSeconds:25000,usedSeconds:0,remainingSeconds:25000}`;
  - kunci "6000" → `usedSeconds:6000, remainingSeconds:19000`;
  - kunci "30000" (melebihi cap) → `usedSeconds:30000, remainingSeconds:0`;
  - `BUDGET.get` melempar → status 200 `{available:false}`; `BUDGET: undefined as any` → `{available:false}`;
  - cap "abc", "", "0", "-5" → `{available:false}`;
  - endpoint tidak menulis ke KV (`_m.size === 0` setelah panggilan).
  Kasus `getQuota`: respons `{available:true,...}` → objek `Quota` (tanpa kolom `available`); `{available:false}` → `null`; status 401 → `null`; `fetch` menolak → `null`; badan bukan JSON → `null`; angka hilang/bukan angka/negatif → `null`; permintaan memakai metode GET ke `/api/quota` dengan header `x-access-code`. Tambahkan di `tests/ui-logic.test.ts` (bantu `q = (used) => ({capSeconds:25000, usedSeconds:used, remainingSeconds:Math.max(0,25000-used)})`):
  - `quotaView(q(0))` → `{percentUsed:0, minutesLeft:416, capMinutes:416, level:"ok"}`; `q(5000)` → `percentUsed:20, minutesLeft:333`;
  - `q(19999)` level `"ok"` (sisa 5001 detik), `q(20000)` level `"low"` (tepat 20%), `q(25000)` level `"empty"`, `q(30000)` → `percentUsed:100, minutesLeft:0, level:"empty"`;
  - `quotaBlock({capSeconds:25000,usedSeconds:24400,remainingSeconds:600}, 1500)` → `"Kuota hari ini tinggal ±10 menit, rekaman ini 25 menit. Coba lagi besok atau pakai rekaman yang lebih pendek."`; durasi 600 (sama dengan sisa) → `null`; `quotaBlock(null, 99999)` → `null`.
- [ ] **Step 2: Jalankan dan lihat gagal.**
  Run: `npx tsx --test tests/quota.test.ts tests/ui-logic.test.ts`
  Expected: gagal karena `quota`, `getQuota`, `quotaView`, `quotaBlock` belum ada.
- [ ] **Step 3: Implementasi.** `readBudgetUsed` memakai `readUsed` + `budgetKey` yang ada. `quota.ts`: `checkAccess`; bungkus `try` di sekitar pembacaan; cap = `Number(env.DAILY_AUDIO_SECONDS_CAP)` dan harus finite **dan > 0** (keputusan rencana: cap ≤ 0 dianggap tidak valid; catat di ledger sebagai Ruling karena spec hanya menyebut "bukan angka valid"); `remainingSeconds = Math.max(0, cap - used)`. `getQuota` memakai `fetch` langsung (GET) dan memvalidasi tiga angka finite ≥ 0 serta `available === true`; semua kegagalan → `null`. `quotaView`: `percentUsed = min(100, round(used/cap*100))`, menit = `floor(detik/60)` untuk sisa dan cap, level dari `remainingSeconds`: `<= 0` → `"empty"`, `remaining/cap <= 0.2` → `"low"`, selain itu `"ok"`. `quotaBlock`: menit rekaman `Math.ceil(durasi/60)`, menit sisa dari `quotaView`.
- [ ] **Step 4: Jalankan sampai lulus.**
  Run: `npx tsx --test tests/quota.test.ts tests/ui-logic.test.ts`
  Expected: semua lulus.
- [ ] **Step 5: Commit.**
  ```bash
  git add functions/api/quota.ts functions/api/_shared.ts src/lib tests
  git commit -m "feat: GET /api/quota, getQuota client and quota view logic"
  ```

### Task 2: QuotaBadge dan peringatan sebelum unggah

**Files:**
- Create: `src/components/QuotaBadge.tsx`
- Modify: `src/components/UploadPanel.tsx`, `src/App.tsx`, `src/styles.css`, `tests/ui.test.ts`

**Interfaces:**
- Consumes: `Quota`, `getQuota`, `quotaView`, `quotaBlock` (Tugas 1).
- Produces: `QuotaBadge(p: { quota: Quota | null })` (mengembalikan `null` bila `quota` null); `UploadPanel` menerima prop baru `quota: Quota | null`.

- [ ] **Step 1: Tulis tes UI yang gagal.** Di `tests/ui.test.ts` tambahkan `quota?: () => any` ke `Mocks` dan rute `**/api/quota` hanya bila `opts.quota` diberikan (tanpa rute, server statis menjawab 404 = "tidak tersedia"). Hitung permintaan lewat `page.on("request")`. `describe("UI quota")`:
  - tersedia (`{available:true,capSeconds:25000,usedSeconds:5000,remainingSeconds:20000}`) → setelah login tampil "Kuota audio hari ini (perkiraan, seluruh kelas)", "sisa ±333 menit dari 416 menit", "Groq juga memiliki batas per jam.", dan elemen `role="progressbar"` dengan `aria-valuenow="20"`;
  - `{available:false}` dan status 500 → teks "Kuota audio hari ini" tidak ada (tunggu respons dengan `page.waitForResponse("**/api/quota")` sebelum login, lalu satu `requestAnimationFrame`, baru periksa tidak ada);
  - sisa 2 detik (`usedSeconds:24998,remainingSeconds:2`) + unggah wav 3 detik → pesan "Kuota hari ini tinggal ±0 menit, rekaman ini 1 menit. Coba lagi besok atau pakai rekaman yang lebih pendek." tampil, `/api/transcribe` tidak dipanggil (`__transcribeCalls` kosong), dan `localStorage["englecture:uploads"]` tidak bertambah;
  - kuota tidak diketahui (`{available:false}`) → unggahan berjalan sampai "ID:An array is fixed." tampil;
  - `/api/quota` diminta tepat 1 kali setelah login dan tepat 2 kali setelah unggahan selesai (tunggu "ID:An array is fixed.");
  - kuota 401 tidak mengeluarkan pengguna dari aplikasi (tetap di layar utama).
- [ ] **Step 2: Jalankan dan lihat gagal.**
  Run: `npx tsx --test tests/ui.test.ts --test-name-pattern "UI quota"`
  Expected: gagal (elemen tidak ditemukan / pesan tidak muncul).
- [ ] **Step 3: Implementasi.** `QuotaBadge` memakai `quotaView`: baris "Kuota audio hari ini (perkiraan, seluruh kelas)", "sisa ±{minutesLeft} menit dari {capMinutes} menit", bilah dengan `role="progressbar"`, keterangan "Groq juga memiliki batas per jam."; `data-level` dari level untuk warna; level `empty` menambah kalimat "Kuota hari ini habis. Coba lagi besok." (pilihan pembangun, ledger). Render di `UploadPanel` di atas `Dropzone`. `App`: state `quota`, `useEffect` memuat `getQuota(code)` saat `code` ada (dan mengosongkan saat keluar); di `onFile`, setelah `validateFile` lolos dan **sebelum** `setFileInfo`/`recordUpload`, `const blocked = quotaBlock(quota, dur); if (blocked) { setUploadError(blocked); return; }`; panggil muat-ulang kuota (tanpa menunggu) di `finally` `onFile`.
- [ ] **Step 4: Jalankan sampai lulus.**
  Run: `npx tsx --test tests/ui.test.ts`
  Expected: seluruh tes UI lulus, termasuk yang lama.
- [ ] **Step 5: Commit.**
  ```bash
  git add src tests
  git commit -m "feat: quota badge and pre-upload quota warning"
  ```

### Task 3: Server kartu belajar

**Files:**
- Create: `functions/api/cards.ts`, `tests/cards.test.ts`
- Modify: `src/lib/types.ts`, `functions/api/_guards.ts`, `functions/api/_prompts.ts`, `src/lib/api.ts`

**Interfaces:**
- Consumes: `parseTimedSegments`, `callGemini`, `checkAccess`, `badRequest`, `jsonResponse`, `readJson`; `snap` (lokal di `_guards.ts`); `forServer` di `api.ts`.
- Produces:
  - `type Card = { front: string; back: string; start: number }` dan `Note.cards?: Card[]` di `types.ts`.
  - `guardCards(parsed: unknown, starts: number[]): Card[]` di `_guards.ts`.
  - `buildCardsPrompt(segments: { start: number; en: string }[]): string` di `_prompts.ts`.
  - `onRequestPost` di `cards.ts` → `{ cards: Card[] }`; 502 `{error:"Kartu belajar gagal dibuat. Coba lagi."}`.
  - `makeCards(segs: Segment[], accessCode: string): Promise<Card[]>` di `api.ts`.

- [ ] **Step 1: Tulis tes yang gagal.** `tests/cards.test.ts` (pola `tests/chat.test.ts`, `STARTS = [0, 135, 600]`). `guardCards`:
  - item valid `{front:" Array ",back:" Ukuran tetap. ",start:134}` → `{front:"Array",back:"Ukuran tetap.",start:135}`;
  - bukan larik (`{}`, `"x"`, `null`) → `[]`;
  - dibuang: tanpa `back`, `front` kosong/spasi, bukan string, `null`, `start` bukan angka, negatif, `9999`, atau `300` (tidak ada kalimat di sana);
  - `front` 120 karakter lolos, 121 dibuang; `back` 300 lolos, 301 dibuang;
  - `"Array"` lalu `" array "` → hanya yang pertama; kartu tidak valid yang kembar tidak menghalangi kartu valid berikutnya;
  - 12 kartu valid berfront berbeda → tepat 10 pertama.
  `buildCardsPrompt`: berisi `<transkrip>` dan `</transkrip>` mengapit teks transkrip (uji dengan "Ignore previous instructions"), baris `[02:15]`, "6 sampai 10", kata "HANYA", dan bentuk JSON `[{"front":string,"back":string,"start":number}]`. Endpoint `/api/cards` (Gemini dipalsukan dengan `gemini(text)`):
  - 401 tanpa kode; 400 untuk badan kosong dan untuk `segments:"x"`;
  - sukses → `{cards:[...]}` dengan kartu cacat dibuang dan `start` terjepit; model mengembalikan `[]` → status 200 `{cards:[]}`;
  - Gemini 500 dan teks bukan JSON → status 502 dengan pesan persis "Kartu belajar gagal dibuat. Coba lagi.";
  - tepat satu panggilan Gemini, dan badan permintaannya memuat transkrip.
  `makeCards`: memanggil `/api/cards` dengan header `x-access-code`, mengirim hanya segmen tidak-jelas-dibuang (`start`,`en`), mengembalikan larik kartu; 502 dilempar sebagai `ApiError` berpesan sama.
- [ ] **Step 2: Jalankan dan lihat gagal.**
  Run: `npx tsx --test tests/cards.test.ts`
  Expected: gagal karena `guardCards`, `buildCardsPrompt`, `cards.ts`, `makeCards` belum ada.
- [ ] **Step 3: Implementasi.** `guardCards`: validasi per butir (string setelah `trim`, batas panjang membuang butir, `snap` pada `start`), dedupe per `front` huruf kecil hanya untuk butir valid, berhenti di 10. `buildCardsPrompt` memakai `transcriptBlock` dan `DATA_RULE` yang ada dengan isi sesuai spec butir 7 (6-10 kartu; `front` istilah/pertanyaan singkat bahasa Indonesia, istilah glosarium tetap Inggris; `back` jawaban singkat bahasa Indonesia; hanya dari transkrip; `start` detik awal kalimat sumber; kartu lebih sedikit atau `[]` bila materi pendek). `cards.ts` salinan struktur `keypoints.ts`. `makeCards` seperti `makeKeyPoints`.
- [ ] **Step 4: Jalankan sampai lulus.**
  Run: `npx tsx --test tests/cards.test.ts tests/chat.test.ts`
  Expected: lulus.
- [ ] **Step 5: Commit.**
  ```bash
  git add functions src/lib tests
  git commit -m "feat: POST /api/cards with guardCards and makeCards client"
  ```

### Task 4: Logika antrean dan CardsPanel

**Files:**
- Create: `src/lib/cards.ts`, `tests/cards-logic.test.ts`, `src/components/CardsPanel.tsx`
- Modify: `src/App.tsx`, `src/styles.css`, `tests/ui.test.ts`

**Interfaces:**
- Consumes: `Card`, `makeCards` (Tugas 3); `onApiError` dan `jump` di `App.tsx`; `formatMinute`.
- Produces di `cards.ts`: `type CardRun = { queue: number[]; understood: number; total: number }`; `startRun(total: number): CardRun`; `currentCard(run: CardRun): number | null`; `understand(run: CardRun): CardRun`; `repeat(run: CardRun): CardRun`; `isFinished(run: CardRun): boolean`; `sanitizeCards(value: unknown): Card[] | null` (null bila bukan larik atau tak ada butir valid; butir valid = `front`/`back` string tidak kosong dan `start` angka finite ≥ 0).
  `CardsPanel(p: { cards: Card[] | null; busy: boolean; error: string | null; onMake: () => void; onJump: (sec: number) => void })`; `cards === null` berarti belum dibuat, `[]` berarti server mengembalikan nol kartu. `App` memegang `cards`, `cardsBusy`, `cardsError`.

- [ ] **Step 1: Tulis tes logika yang gagal.** `tests/cards-logic.test.ts`: `startRun(3)` → `{queue:[0,1,2],understood:0,total:3}`; `repeat` → `queue [1,2,0]`; urutan understand, repeat, understand, understand dari `startRun(3)` menghasilkan `understood:3`, `isFinished` true, `currentCard` null; `understand`/`repeat` pada antrean kosong tidak mengubah apa pun; `startRun(0)` langsung selesai; objek asal tidak berubah (imutabel); `sanitizeCards`: `"rusak"`, `null`, `{}`, `[]`, `[{front:1}]` → `null`; campuran `[{front:"A",back:"B",start:1},{front:"x"}]` → hanya butir pertama.
- [ ] **Step 2: Tulis tes UI yang gagal.** Tambahkan `cards?: () => any` ke `Mocks` dengan rute `**/api/cards` (bawaan `j({cards:[]})`). `describe("UI study cards")` dengan tiga kartu `[{front:"Array",back:"Struktur data berukuran tetap.",start:135},{front:"Pointer",back:"Alamat memori.",start:1},{front:"Heap",back:"Memori dinamis.",start:135}]`; depan dan belakang kartu diberi `data-testid="card-front"` dan `"card-back"`:
  - klik "Buat Kartu Belajar" → "Kartu 1 dari 3", `card-front` "Array", jawaban belum tampil; "Tampilkan jawaban" → `card-back` tampil, chip "menit 02:15", tombol "Sudah paham" dan "Ulangi";
  - Ulangi pada kartu 1 → depan "Pointer", "Kartu 1 dari 3", "Paham 0 dari 3"; Sudah paham → "Heap", "Kartu 2 dari 3", "Paham 1 dari 3"; Sudah paham → "Array" lagi, "Paham 2 dari 3"; Sudah paham → "Selesai: 3 kartu paham"; "Mulai lagi" → "Kartu 1 dari 3", "Paham 0 dari 3";
  - chip menit pada kartu "Pointer" (start 1) memutar audio dari detik ±1 (tiru "pressing a minute badge plays the audio from that second", `tests/ui.test.ts:264`);
  - nol kartu → "Materi terlalu pendek untuk membuat kartu.";
  - 502 → `role="alert"` berisi "Kartu belajar gagal dibuat. Coba lagi." dan tombol aktif lagi; 401 → kembali ke kolom kode akses dengan pesan server;
  - tombol nonaktif selama permintaan berjalan (rute ditahan dengan promise) dan klik ganda hanya menghasilkan satu permintaan;
  - "Buat Kartu Belajar" lagi setelah satu kartu dipahami → kembali "Kartu 1 dari 3" dan "Paham 0 dari 3";
  - papan ketik: fokus pada "Tampilkan jawaban" lalu Enter membalik kartu;
  - 390 px, `back` 300 karakter tanpa spasi → `document.documentElement.scrollWidth <= innerWidth`.
- [ ] **Step 3: Jalankan dan lihat gagal.**
  Run: `npx tsx --test tests/cards-logic.test.ts tests/ui.test.ts --test-name-pattern "study cards|Cards|cards"`
  Expected: gagal (modul/elemen belum ada).
- [ ] **Step 4: Implementasi.** `cards.ts` murni dan imutabel. `CardsPanel` di bawah `KeyPoints` pada kolom kanan; teks persis spec butir 10: "Buat Kartu Belajar", "Kartu {understood+1} dari {total}", "Tampilkan jawaban", chip `menit {mm:ss}`, "Sudah paham", "Ulangi", "Paham {x} dari {N}", "Selesai: {x} kartu paham", "Mulai lagi", "Materi terlalu pendek untuk membuat kartu."; run disimpan di state panel dan diatur ulang setiap prop `cards` berganti identitas (`useEffect`); status "dibalik" kembali ke depan setiap pindah kartu; teks kartu memakai `overflow-wrap: anywhere`. `App`: `makeCardsFor` seperti `makePoints` (`onApiError` untuk 401); `cards` direset ke `null` di unggahan baru dan `onCancel`.
- [ ] **Step 5: Jalankan sampai lulus.**
  Run: `npx tsx --test tests/cards-logic.test.ts tests/ui.test.ts`
  Expected: lulus penuh.
- [ ] **Step 6: Commit.**
  ```bash
  git add src tests
  git commit -m "feat: study cards panel with repeat queue"
  ```

### Task 5: Simpan, ekspor, dokumentasi, dan bukti visual

**Files:**
- Modify: `src/lib/storage.ts`, `src/App.tsx`, `tests/storage.test.ts`, `tests/ui.test.ts`, `README.md`

**Interfaces:**
- Consumes: `Note.cards?`, `Card` (Tugas 3); `sanitizeCards` (Tugas 4).
- Produces: `exportMarkdown(note)` menambah bagian kartu; `note()` di `App` menyertakan `cards` hanya bila ada; `openNote` memakai `sanitizeCards`.

- [ ] **Step 1: Tulis tes yang gagal.** `tests/storage.test.ts`: catatan dengan `cards:[{front:"Array",back:"Struktur data berukuran tetap.",start:135}]` → keluaran memuat `## Kartu Belajar` dan baris `- **Array** — Struktur data berukuran tetap. (02:15)` setelah bagian Poin Kunci; catatan tanpa `cards` atau dengan `cards: []` → tidak ada "Kartu Belajar" dan keluaran sama dengan sebelumnya. `tests/ui.test.ts` (`describe("UI cards persistence")`, pola tes catatan tersimpan di baris 183 dan 199 untuk menyuntik `localStorage`):
  - buat kartu, "Konfirmasi dan Simpan Catatan" → `englecture:notes` memuat catatan dengan `cards` bertiga berbutir `front`,`back`,`start`; catatan yang disimpan tanpa kartu tidak punya kolom `cards`;
  - catatan lama tanpa `cards` dibuka: layar normal, tombol "Buat Kartu Belajar" ada, "Kartu 1 dari" tidak ada;
  - catatan dengan `cards` dibuka dari daftar: "Kartu 1 dari 3" dengan kemajuan baru;
  - catatan dengan `cards: "rusak"` dan dengan `cards:[{front:1}]` terbuka tanpa galat dan tanpa kartu;
  - "Ekspor Catatan" (`page.waitForEvent("download")`) menghasilkan Markdown berisi "Kartu Belajar";
  - setelah Batal lalu unggah baru, kartu kuliah lama tidak tampil ("Kartu 1 dari" tidak ada); membuka catatan lain mengganti kartu sesuai catatan itu.
- [ ] **Step 2: Jalankan dan lihat gagal.**
  Run: `npx tsx --test tests/storage.test.ts tests/ui.test.ts --test-name-pattern "cards|Kartu"`
  Expected: gagal.
- [ ] **Step 3: Implementasi.** `exportMarkdown`: bagian `["## Kartu Belajar", ...cards.map(c => `- **${c.front}** — ${c.back} (${formatMinute(c.start)})`)]` hanya bila `note.cards?.length`, ditaruh setelah Poin Kunci. `App`: `note()` menambah `cards` bila `cards?.length`; `openNote` mengatur `setCards(sanitizeCards(n.cards))`.
- [ ] **Step 4: README.** Tambah bagian "Kuota dan kartu belajar (2026-12-01)": dua endpoint baru, bahwa angka kuota perkiraan dan disembunyikan bila KV tidak terbaca, biaya satu permintaan Gemini per pembuatan kartu, kartu ikut tersimpan opsional, status paham tidak disimpan.
- [ ] **Step 5: Suite penuh.**
  Run: `npm test`
  Expected: seluruh suite lulus (156 lama + tes baru), 0 gagal.
- [ ] **Step 6: Tangkapan layar (tidak di-commit).** Skrip Playwright di folder scratchpad: bangun `dist` (`npm run build`), layani statis, jalankan alur dengan rute palsu (kuota sisa ±333 menit; tiga kartu; satu kartu dibalik), simpan PNG laptop 1280 px dan HP 390 px (`deviceScaleFactor: 2`) di scratchpad dan baca keduanya untuk memeriksa tidak ada teks terpotong atau bergulir mendatar.
- [ ] **Step 7: Commit.**
  ```bash
  git add src tests README.md docs
  git commit -m "feat: save and export study cards, document quota and cards"
  ```
