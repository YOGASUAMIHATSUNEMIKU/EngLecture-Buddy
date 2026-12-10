# Layar Masuk yang Hidup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ganti layar kode akses yang kosong dengan layar masuk yang rapi, interaktif, dan bergerak halus, dan periksa kode saat dimasukkan.

**Architecture:** `checkCode` memakai `GET /api/quota` (sudah dilindungi kode akses) untuk membedakan kode salah (401), benar (200), dan tidak pasti (jaringan/5xx, pengguna tetap masuk). `App.enter` menjadi async dan membawa kuota dari pemeriksaan itu, sehingga tetap satu permintaan `/api/quota` per masuk. Tampilan dan gerak murni CSS plus kelas dari React; satu aturan global `prefers-reduced-motion` mematikan semua gerak.

**Tech Stack:** React + TypeScript (esbuild), CSS biasa. Tes: `npx tsx --test` (node:test, shim `vitest`; UI Playwright + node:assert). Tanpa pustaka baru.

**Spec:** `docs/superpowers/specs/2026-12-02-access-screen-design.md`

## Global Constraints

- Tanpa dependensi, endpoint, atau penyimpanan baru. Arti kode akses tidak berubah.
- Teks tetap: judul "Masuk ke kelas", placeholder "Kode akses kelas", tombol "Masuk" (saat diperiksa "Memeriksa…", nonaktif), pesan salah "Kode akses salah. Periksa lagi kode dari ketua kelas.", tombol mata berlabel "Tampilkan kode" / "Sembunyikan kode" dengan `aria-pressed`, tiga langkah "1 Unggah rekaman", "2 Baca terjemahan", "3 Tanya AI", kalimat "Pahami materi kuliah berbahasa Inggris".
- Tiap animasi di bawah 0,5 detik, tidak pernah menghalangi mengetik atau menekan tombol. Satu aturan global `@media (prefers-reduced-motion: reduce)` mematikan semua animasi dan transisi aplikasi.
- Hasil pemeriksaan tidak pasti (jaringan putus, 5xx, lainnya) = pengguna tetap masuk; server tetap penentu akhir.
- Total satu permintaan `/api/quota` per masuk; tes lama "reads the quota once after login and again after an upload" tetap lulus tanpa diubah.
- Tes lama "a 401 on the quota does not sign the user out" dihapus dan digantikan tes penolakan (ledger Ruling). Tes lain tidak diubah.
- Tanpa geseran mendatar di 390 px.
- Perintah suite penuh: `npm test`. Berkas tunggal: `npx tsx --test tests/<berkas>.test.ts`.
- Setiap pesan commit diakhiri dua baris persis:
  `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` dan
  `Claude-Session: https://claude.ai/code/session_013Wk3nvdmVtGAwUyabYzQcQ`
- Warna, jarak, nama kelas CSS, urutan jeda animasi, dan bentuk ikon mata adalah pilihan pembangun.

## Review Focus

1. Jaringan putus atau 5xx saat memeriksa kode: pengguna masuk, tombol tidak pernah tersangkut "Memeriksa…". (Tugas 1)
2. Enter dua kali atau klik ganda saat diperiksa: hanya satu permintaan. (Tugas 1)
3. Salah ketik lalu benar: pesan galat hilang dan pengguna masuk; isian tidak terhapus setelah salah. (Tugas 1)
4. "Kurangi gerakan" aktif: tidak ada animasi atau transisi berjalan di mana pun, termasuk bilah kuota dan bilah proses yang sudah ada. (Tugas 2)
5. Papan ketik dan layar sempit: urutan Tab isian, mata, Masuk; tombol mata tidak mengirim formulir; galat dibacakan (`role="alert"`); 390 px tanpa geseran mendatar walau pesan galat panjang. (Tugas 2)

---

### Task 1: Pemeriksaan kode saat masuk

**Files:**
- Modify: `src/lib/api.ts`, `src/App.tsx`, `src/components/AccessGate.tsx`, `tests/ui.test.ts`
- Test: `tests/check-code.test.ts` (baru)

**Interfaces:**
- Consumes: `Quota`, validasi angka yang sudah ada di `getQuota` (`src/lib/api.ts`).
- Produces:
  - `checkCode(accessCode: string): Promise<{ status: "ok" | "wrong" | "unknown"; quota: Quota | null }>` di `api.ts`: 401 → `{status:"wrong", quota:null}`; 200 → `{status:"ok", quota}` (`quota` null bila `available:false` atau bentuk tidak valid); jaringan putus, 5xx, atau badan tidak terbaca pada status non-401 → `{status:"unknown", quota:null}`; tidak pernah melempar. `getQuota` menjadi `(await checkCode(c)).quota` dengan perilaku lama (tes `tests/quota.test.ts` tetap lulus).
  - `AccessGate` menerima prop `busy: boolean`; `onEnter: (code: string) => void`.
  - `App.enter` async: tahan masuk saat `"wrong"` (pesan di atas, `gateError`), selain itu menyimpan kode, mengisi `quota` dari hasil, dan efek pemuatan kuota tidak mengambil lagi untuk kode yang baru diperiksa.

- [ ] **Step 1: Tulis tes yang gagal.** `tests/check-code.test.ts` (pola `tests/quota.test.ts`, `withFetch`, `json`): 401 → `{status:"wrong",quota:null}`; 200 dengan `{available:true,capSeconds:25000,usedSeconds:5000,remainingSeconds:20000}` → `{status:"ok", quota:{capSeconds:25000,usedSeconds:5000,remainingSeconds:20000}}`; 200 `{available:false}` → `{status:"ok",quota:null}`; 200 dengan badan bukan JSON → `{status:"ok",quota:null}`; 500 dan `fetch` menolak → `{status:"unknown",quota:null}`; permintaan GET ke `/api/quota` dengan header `x-access-code`. Di `tests/ui.test.ts` hapus "a 401 on the quota does not sign the user out" dan tambah `describe("UI access check")`:
  - kode salah (rute kuota `j({error:"Kode akses salah."},401)`) → tetap di layar masuk, `role="alert"` berisi "Kode akses salah. Periksa lagi kode dari ketua kelas.", isian masih "kelas-d", dan "Catatan Anda" tidak tampil;
  - salah lalu benar (rute berganti ke `{available:true,...}`): isian diubah, Masuk → pesan galat hilang dan layar utama tampil;
  - 500 dan jaringan putus (`route.abort()`) → tetap masuk;
  - `{available:false}` → masuk, tanpa indikator kuota;
  - selama pemeriksaan (rute ditahan promise) tombol bernama "Memeriksa…" nonaktif; Enter dua kali menghasilkan tepat satu permintaan `/api/quota`; setelah dilepas pengguna masuk.
- [ ] **Step 2: Jalankan dan lihat gagal.**
  Run: `npx tsx --test tests/check-code.test.ts tests/ui.test.ts`
  Expected: gagal (`checkCode` belum ada; kode salah masih masuk).
- [ ] **Step 3: Implementasi.** Ekstrak pembacaan respons kuota yang ada di `getQuota` menjadi bagian `checkCode`. `App`: `useRef` `quotaFor` berisi kode yang kuotanya sudah dimuat saat masuk; efek `[code]` melewati pengambilan bila `quotaFor.current === code`, dan mengosongkannya saat `code` null. State `gateBusy` mengunci pengiriman ganda (abaikan `onEnter` selagi `busy`) dan selalu dikembalikan ke false, juga saat pemeriksaan melempar. `AccessGate` memakai `busy` untuk label "Memeriksa…" dan menonaktifkan tombol.
- [ ] **Step 4: Jalankan sampai lulus.**
  Run: `npm test`
  Expected: seluruh suite lulus (tes lama "reads the quota once after login..." tidak diubah).
- [ ] **Step 5: Commit.**
  ```bash
  git add src tests
  git commit -m "feat: verify the access code on the gate"
  ```

### Task 2: Tampilan dan gerak layar masuk

**Files:**
- Modify: `src/components/AccessGate.tsx`, `src/App.tsx`, `src/styles.css`, `tests/ui.test.ts`

**Interfaces:**
- Consumes: `AccessGate` dengan `busy` (Tugas 1); ikon dari `Header.tsx` (boleh diekstrak menjadi komponen `Logo` bersama bila lebih rapi).
- Produces: markup layar masuk dengan `data-testid="gate-card"` pada kartu; tombol mata `type="button"`; kelas pemicu getar yang dipasang dari React saat ada galat; aturan global `@media (prefers-reduced-motion: reduce)` di `styles.css`.

- [ ] **Step 1: Tulis tes UI yang gagal.** `describe("UI access screen")` di `tests/ui.test.ts`:
  - layar masuk menampilkan "EngLecture Buddy", "Pahami materi kuliah berbahasa Inggris", dan tiga langkah "1 Unggah rekaman", "2 Baca terjemahan", "3 Tanya AI";
  - kolom berjenis `password` secara bawaan; tombol "Tampilkan kode" mengubahnya jadi `text`, labelnya jadi "Sembunyikan kode" dengan `aria-pressed="true"`, dan menekannya tidak mengirim formulir (tidak ada permintaan `/api/quota`);
  - urutan Tab dari kolom: tombol mata lalu "Masuk";
  - `emulateMedia({ reducedMotion: "reduce" })` sebelum memuat: `parseFloat(getComputedStyle(gate-card).animationDuration)` ≤ 0,001 detik, dan bilah proses atau bilah kuota juga tidak bertransisi (`transitionDuration` ≤ 0,001 detik);
  - tanpa preferensi itu, kartu punya `animationDuration` > 0 dan ≤ 0,5 detik;
  - kode salah dengan pesan galat panjang (rute 401 dengan `error` 300 karakter tanpa spasi pun cukup, bukan pesan klien): di 390 px `scrollWidth - innerWidth <= 0`; juga tanpa galat di 390 px;
  - setelah kode salah, kolom isian tetap berfokus (pengguna bisa langsung mengoreksi).
- [ ] **Step 2: Jalankan dan lihat gagal.**
  Run: `npx tsx --test tests/ui.test.ts`
  Expected: gagal (tombol mata, tiga langkah, dan data-testid belum ada).
- [ ] **Step 3: Implementasi.** Layar masuk di tengah halaman (vertikal dan horizontal, batas lebar kartu ±360 px), bukan lagi `<main className="app"><h1>`; logo, kartu, dan tiga langkah muncul berurutan (CSS `@keyframes` naik-dan-memudar dengan `animation-delay` bertahap, `animation-fill-mode: both`); kolom menyala saat fokus (transisi `box-shadow`/`border-color`); getar `@keyframes` singkat pada kartu saat `error` berubah (pasang kelas, bukan ganti `key` kartu agar isian tidak hilang); tombol mata di dalam kolom; `autoFocus` pada kolom; aplikasi utama memakai animasi masuk memudar singkat (`.app` atau pembungkus) setelah masuk. `@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; scroll-behavior: auto !important; } }` di akhir `styles.css`.
- [ ] **Step 4: Jalankan sampai lulus.**
  Run: `npm test`
  Expected: seluruh suite lulus.
- [ ] **Step 5: Tangkapan layar (tidak di-commit).** Skrip Playwright di scratchpad (pola `shots.mjs`): bangun `dist`, simpan PNG laptop 1280 px dan HP 390 px (`deviceScaleFactor: 2`) untuk keadaan awal, kode salah (galat tampil), dan kode terlihat; baca keduanya untuk memeriksa tidak ada teks terpotong atau kosong yang janggal.
- [ ] **Step 6: Commit.**
  ```bash
  git add src tests
  git commit -m "feat: designed, animated access screen with reduced-motion support"
  ```
