# Polish batch (2026-12-05): design

Approved by the owner in chat ("kerjakan saja langsung semuanya yang belum"). Small-change design: each item is a few lines, built in this order, each with tests first and its own commit.

## Goal
Remove the remaining "users get stuck" points from the suggestion table and add the study features students asked for, without new infrastructure and without new paid-API pressure beyond one Gemini call per "ringkas per bagian".

## Non-goals
- Owner quota-status page (needs a separate owner secret and new KV counters): deferred, explained in HANDOFF.
- Any server-side storage of lectures, accounts, or analytics.
- Real PDF generation library (no new dependency).

## Items and decisions (my calls, recorded so they can be reversed)
1. **Quota message.** `resetHint(now)` in `src/lib/limits.ts` returns "±N jam lagi" / "±N menit lagi" until the next Jakarta midnight (the day key `budget:<YYYY-MM-DD>` flips then). `quotaBlock(q, duration, now)` and the empty-quota note use it and point to saved notes. Server 429 text unchanged (the client re-checks the quota first, so it is rarely seen). The old pinned test text changes on purpose.
2. **Phone transcript.** At width <= 640 px each row stacks: time chip, English, Indonesian (accent left border). Column header row is hidden there. No horizontal scroll at 390 px.
3. **Suggested questions.** Four chips shown only while the chat has no messages and the panel is not busy; clicking sends that question through the normal `ask` path (same limits, history, formatting).
4. **Section summaries.** `POST /api/sections` (Gemini, same guards/limits style as `/api/cards`): returns up to 8 `{title <= 80, summary <= 200, start}`; `start` snapped to a real segment start, sorted, deduped, clamped. Client panel "Ringkasan Per Bagian" (full-screen dialog like Key Points), click a section = seek audio. Not persisted in notes (on-demand), included in exports only when present on screen.
5. **Spaced-repetition-lite for cards.** Each card keeps `misses` (integer 0..99). Study mode orders the queue by misses (most missed first, ties keep lecture order); "Belum paham" increments `misses`, "Paham" on first try does not. Round summary: "N dari M paham di percobaan pertama". `sanitizeCards`, notes and backup accept and clamp `misses` (absent = 0, old notes keep working).
6. **PDF/Word export.** Pure `exportHtml(note)` in `src/lib/exportDoc.ts` (everything HTML-escaped; transcript table, key points, cards). Word: Blob `application/msword` named `.doc` (HTML inside, opens in Word). PDF: hidden iframe + `print()` (the browser's "Save as PDF"). Buttons beside "Ekspor Catatan".
7. **Report a problem.** "Salin info masalah" in the Guide dialog: shows a read-only textarea (version, browser, window width, last error message) and a copy button. Contains no lecture content, no access code.
8. **Dark mode.** CSS variables + `data-theme="dark"` on `<html>`; header toggle (sun/moon) with three-state memory: stored choice in `localStorage` (try/catch) else `prefers-color-scheme`. All hard-coded tints move to variables. Reduced-motion block stays last.

## Approaches considered
- Dark mode via a second stylesheet vs variables: variables win (one source of truth, no flash).
- PDF via a JS library vs print dialog: print dialog wins (no dependency, works offline, Indonesian users know "Simpan sebagai PDF").
- Section summaries stored in notes vs on demand: on demand wins (no schema change, no backup-format risk).

## Review focus
Backup/restore with and without `misses`; HTML escaping in export; dark-mode contrast of every tinted block; quota hint around midnight WIB; summaries with 1-segment and very long transcripts.
