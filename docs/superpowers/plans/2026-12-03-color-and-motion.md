# Warna layar utama dan gerak layar lain Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Layar utama lebih berwarna (palet wireframe: biru `#2563eb`) dan layar lain bergerak halus.

**Architecture:** Hampir seluruhnya CSS (`src/styles.css`); ikon kartu lewat `::before` dengan latar SVG (tanpa teks, agar nama aksesibel dan `getByText` tidak berubah). Markup hanya bertambah: indikator mengetik di chat dan `key` pada sisi depan kartu belajar. Satu aturan global `prefers-reduced-motion` yang sudah ada mematikan semuanya.

**Tech Stack:** React + TypeScript (esbuild), CSS biasa. Tes: `npx tsx --test tests/ui.test.ts`, suite penuh `npm test`. Tanpa pustaka baru.

**Spec:** `docs/superpowers/specs/2026-12-03-color-and-motion-design.md`

## Global Constraints

- Teks, label, placeholder, dan `data-testid` yang ada tidak berubah (termasuk "Pahami materi kuliah berbahasa Inggris").
- Tiap animasi ≤ 0,5 detik (kecuali kilau bilah proses yang berulang selama proses berjalan); tidak pernah menghalangi klik atau mengetik; `.app` hanya boleh animasi opasitas (bilah sticky/fixed).
- Teks tetap gelap di atas latar terang; teks putih hanya di atas biru tua (`#1e40af`–`#2563eb`).
- Tanpa geseran mendatar di 390 px. Tanpa dependensi baru.
- Perintah suite: `npm test`. Setiap commit diakhiri:
  `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` dan
  `Claude-Session: https://claude.ai/code/session_013Wk3nvdmVtGAwUyabYzQcQ`

## Review Focus

1. "Kurangi gerakan" aktif: tidak ada animasi/transisi baru berjalan (kilau, pesan chat, kartu). (Tugas 2)
2. Tombol mata di layar masuk tidak bergeser saat disorot (aturan hover baru tidak menimpa `transform`-nya). (Tugas 2)
3. Layar sempit 390 px: header gradasi dan kartu berwarna tanpa geseran mendatar. (Tugas 1)
4. Area unggah saat nonaktif (belum centang izin) tetap terbaca nonaktif walau berwarna biru. (Tugas 1)
5. Kartu belajar: fokus papan ketik dan pembaca layar tetap bekerja setelah `key` ditambahkan. (Tugas 2)

---

### Task 1: Warna layar utama

**Files:** Modify `src/styles.css`, `tests/ui.test.ts`.

**Interfaces:** Produces: kelas/selektor CSS saja; tidak ada API baru.

- [ ] **Step 1: Tes gagal.** `describe("UI color refresh")` di `tests/ui.test.ts`: setelah login, (a) `.topbar` punya `backgroundImage` berisi "gradient"; (b) label `.upload` (sebelum izin dicentang) berlatar `rgb(37, 99, 235)` dan input berkasnya tetap `disabled`; (c) `h2` di `panel-input`, `tips`, `panel-saved` punya `::before` dengan `backgroundImage` berisi "url(" dan teks `h2` tidak berubah ("Input Audio Kuliah", "Tips Rekaman", "Catatan Anda"); (d) `.consent` berlatar bukan putih/transparan; (e) di 390 px: `scrollWidth - innerWidth <= 0`.
- [ ] **Step 2: Jalankan, lihat gagal.** `npx tsx --test tests/ui.test.ts` — Expected: tes baru gagal, lainnya lulus.
- [ ] **Step 3: Implementasi di `src/styles.css`.** Latar halaman gradasi biru muda di atas; `.topbar` gradasi `#1e40af`→`#2563eb` dengan teks putih, logo dalam ubin putih, langkah `done/current/next` disesuaikan (current: putih berteks biru); `.card > h2` flex; ikon `::before` 28 px bulat berwarna (biru input, kuning tips, hijau catatan, biru transkrip/chat) dengan SVG putih sebagai `background-image`; garis atas tipis berwarna pada kartu bertema; `.consent` kotak biru muda; `.dropzone` latar biru muda, tombol `.upload` tetap biru pekat saat `.off` (nonaktif ditandai `opacity` dan `cursor: not-allowed`); `.quota[data-level="ok"]` nuansa hijau (aturan low/empty tetap); gelembung bot berbatas kiri biru.
- [ ] **Step 4: Lulus.** `npm test` — Expected: seluruh suite lulus.
- [ ] **Step 5: Commit.** `git add src tests && git commit -m "feat: colorful main screen in the wireframe palette"`

### Task 2: Gerak di layar lain

**Files:** Modify `src/styles.css`, `src/components/ChatPanel.tsx`, `src/components/CardsPanel.tsx`, `tests/ui.test.ts`.

**Interfaces:** Produces: keyframes `rise` (sudah ada), `shimmer`, `flipin`, `pop`, `glow`, `blink`; indikator mengetik `<div className="typing" aria-hidden="true">` saat `busy` di `ChatPanel` (bukan kelas `bubble`).

- [ ] **Step 1: Tes gagal.** `describe("UI motion")`: (a) kartu di layar utama punya `animationName` "rise", durasi >0 dan ≤0,5 detik; (b) selagi `/api/chat` ditahan, `.typing` tampil, lalu hilang setelah dijawab, dan `.bubble.bot` ber-`animationName` "rise"; (c) selagi `/api/transcribe` ditahan, `.process .bar span` ber-`animationName` "shimmer"; (d) `card-back` ber-`animationName` "flipin" dan `.study-done` "pop"; (e) baris aktif (`data-active="true"`) ber-`animationName` "glow" (putar audio lewat tombol lencana menit); (f) dengan `emulateMedia({reducedMotion:"reduce"})` durasi semua animasi di atas ≤0,001 detik; (g) tombol mata di layar masuk: `transform` komputasi saat `hover()` sama dengan sebelum disorot.
- [ ] **Step 2: Jalankan, lihat gagal.** `npx tsx --test tests/ui.test.ts` — Expected: tes gerak baru gagal.
- [ ] **Step 3: Implementasi.** `ChatPanel`: render `.typing` (tiga titik, `blink` berurutan) di dalam log saat `p.busy`. `CardsPanel`: beri `key={idx}` pada `<p className="card-front">`. CSS: `.grid .card` `rise .45s ease backwards` dengan jeda bertahap `:nth-child`; hover tombol terangkat (`button:not(:disabled):hover`, `.upload:hover`) dengan pengecualian `.gate-field .eye:hover { transform: translateY(-50%) }`; `.dropzone.over` bergaris solid dan bercahaya; `.process .bar span` kilau `shimmer` berulang; `.bubble` `rise .3s`; `.row[data-active="true"]` `glow .6s`; `.card-back` `flipin .35s` (rotateX dari -90°, origin atas); `.study-done` `pop .45s` dengan latar hijau lembut.
- [ ] **Step 4: Lulus.** `npm test` — Expected: seluruh suite lulus.
- [ ] **Step 5: Tangkapan layar (tidak di-commit).** Jalankan `landing.mjs` ke tag "new" (laptop dan HP), baca keduanya.
- [ ] **Step 6: Commit.** `git add src tests && git commit -m "feat: motion on chat, transcript, process bar and study cards"`
