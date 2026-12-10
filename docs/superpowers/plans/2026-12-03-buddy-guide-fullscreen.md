# Buddy, Panduan, Layar Penuh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Logo buddy bergerak, jendela Panduan (cara pakai + batasan), dan layar penuh mengambang untuk transkrip, poin kunci, kartu belajar.

**Architecture:** Hook `useDialog` (perilaku dialog) + `PanelHead` (judul + tombol Perbesar/Tutup) dipakai bersama; `GuideDialog` baru membaca angka dari `src/config.ts`; `Logo` diganti SVG buddy dengan animasi CSS.

**Tech Stack:** React + TypeScript (esbuild), CSS. Tes: `npx tsx --test`, suite `npm test`. Tanpa pustaka baru.

**Spec:** `docs/superpowers/specs/2026-12-03-buddy-guide-fullscreen-design.md`

## Global Constraints
- Teks, label, placeholder, `data-testid` yang ada tidak berubah; tes Tanya Materi layar penuh (`Perbesar Tanya Materi`, `Tutup Tanya Materi`, dialog bernama "Tanya Materi") tetap lulus.
- Gerak hanya CSS dan mati di "kurangi gerakan" (aturan global); tanpa geseran mendatar di 390 px; tanpa dependensi baru.
- Angka batasan di Panduan diambil dari `src/config.ts`.
- Perintah suite: `npm test`. Commit diakhiri:
  `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` dan
  `Claude-Session: https://claude.ai/code/session_013Wk3nvdmVtGAwUyabYzQcQ`

## Review Focus
1. Dua dialog tidak pernah terbuka bersamaan; Esc menutup hanya yang atas; fokus kembali ke tombol pembukanya. (Tugas 1, 3)
2. Menutup layar penuh tidak mereset isi (pesan chat, kartu yang dibalik, teks pencarian, terjemahan yang diedit). (Tugas 1)
3. "Kurangi gerakan": kedip/naik-turun logo tidak berjalan. (Tugas 2)
4. Panduan terbaca di layar masuk sebelum login, 390 px tanpa geseran mendatar. (Tugas 3)
5. Angka di Panduan sama dengan `config.ts` bila konstanta berubah. (Tugas 3)

---
### Task 1: Hook dialog bersama dan layar penuh semua bagian
**Files:** Create `src/lib/useDialog.ts`, `src/components/PanelHead.tsx`. Modify `ChatPanel.tsx`, `TranscriptView.tsx`, `KeyPoints.tsx`, `CardsPanel.tsx`, `src/styles.css`, `tests/ui.test.ts`.
**Interfaces:** Produces `useDialog(active: boolean, onClose: () => void, panelRef, returnFocusRef): void` (kunci gulir halaman, fokus awal ke `[data-autofocus]` atau tombol pembuka, Tab berputar, Esc memanggil `onClose`) dan `<PanelHead id name full toggleRef onToggle />` (tombol aria-label "Perbesar {name}" / "Tutup {name}").
- [ ] Step 1: Tes gagal (`describe("UI full screen panels")`): untuk Transkrip ("Transkrip Dua Bahasa"), Poin Kunci, Kartu Belajar: tombol "Perbesar X" membuka `role=dialog` bernama X yang lebar ≥ 90% layar; Esc menutup dan fokus kembali ke tombol; teks pencarian transkrip dan kartu yang sudah dibalik tetap utuh setelah dibuka lalu ditutup; hanya satu dialog di DOM; di 390 px tanpa geseran mendatar.
- [ ] Step 2: Jalankan, lihat gagal.
- [ ] Step 3: Implementasi: ekstrak logika dari `ChatPanel` ke `useDialog`; terapkan ke empat panel dengan `PanelHead`; ganti `.chat-full`/`.chat-head` menjadi `.panel-full`/`.panel-head`; CSS layar penuh untuk `.rows`, `.points`, `.study`.
- [ ] Step 4: `npm test` lulus. Commit `feat: full-screen floating dialogs for transcript, key points and study cards`.

### Task 2: Logo buddy dan header
**Files:** Modify `src/components/Logo.tsx`, `Header.tsx`, `AccessGate.tsx`, `src/styles.css`, `tests/ui.test.ts`.
**Interfaces:** `Header` menerima `onGuide: () => void`; tombol bernama "Panduan". `Logo({size})` tetap `aria-hidden`.
- [ ] Step 1: Tes gagal: header punya tombol "Panduan"; logo punya elemen `.buddy-eye` berkedip (`animationName` "blink-eye", durasi >0); "kurangi gerakan": durasi ≤ 0,001 dtk; teks "EngLecture Buddy" dan "Pahami materi kuliah berbahasa Inggris" tetap.
- [ ] Step 2: Jalankan, lihat gagal.
- [ ] Step 3: Implementasi SVG buddy (gelembung putih, mata, pipi, senyum, headphone kuning) di atas ubin biru; header: bingkai putih pada logo, tombol Panduan gaya ghost di kanan; keyframes `blink-eye` dan `bob`.
- [ ] Step 4: `npm test` lulus. Commit `feat: buddy logo and livelier header`.

### Task 3: Panduan dan batasan
**Files:** Create `src/components/GuideDialog.tsx`. Modify `App.tsx`, `AccessGate.tsx`, `src/styles.css`, `tests/ui.test.ts`.
**Interfaces:** `GuideDialog({ open, onClose, returnFocusRef })`; `AccessGate` menerima `onGuide`; teks tautan di layar masuk "Panduan dan batasan".
- [ ] Step 1: Tes gagal: tombol "Panduan" di header dan tautan "Panduan dan batasan" di layar masuk membuka dialog bernama "Panduan"; memuat bagian "Cara memakai" dan "Batasan"; berisi angka dari config (`MAX_AUDIO_SECONDS/60`, `MAX_FILE_BYTES/1048576`, `MAX_UPLOADS_PER_DAY`, `MAX_QUESTION_CHARS`, `MAX_HISTORY_TURNS`) — tes mengimpor `src/config` dan memeriksa teksnya; Esc menutup, fokus kembali; 390 px tanpa geseran; dari layar masuk, menutup panduan tidak menghapus kode yang sudah diketik.
- [ ] Step 2: Jalankan, lihat gagal.
- [ ] Step 3: Implementasi `GuideDialog` memakai `useDialog`; isi dari spec; angka lewat `config.ts`.
- [ ] Step 4: `npm test` lulus. Commit `feat: in-app guide with usage steps and limits`.
- [ ] Step 5: Tangkapan layar laptop dan HP (header, panduan, transkrip/kartu layar penuh), tidak di-commit.
