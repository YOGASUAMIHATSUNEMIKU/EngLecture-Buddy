import { MAX_SEGMENTS, UNCLEAR_LABEL } from "../config";
import { formatMinute } from "./format";
import { jakartaDay } from "./limits";
import { sanitizeCards, withMisses } from "./cards";
import type { KeyPoint, Note, Section, Segment } from "./types";

type Store = Pick<Storage, "getItem" | "setItem">;
const KEY = "englecture:notes";

function defaultStore(): Store | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

// null = stored data exists but is unreadable (callers must not overwrite it)
function readNotes(store: Store | null): Note[] | null {
  try {
    const raw = store?.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function listNotes(store: Store | null = defaultStore()): Note[] {
  return readNotes(store) ?? [];
}

export function deleteNote(id: string, store: Store | null = defaultStore()): void {
  const notes = readNotes(store);
  if (!notes) return;
  try { store?.setItem(KEY, JSON.stringify(notes.filter((n) => n.id !== id))); } catch { /* ignore */ }
}

export function saveNote(note: Note, store: Store | null = defaultStore()): { ok: true } | { ok: false; reason: string } {
  try {
    if (!store) throw new Error("no storage");
    const existing = readNotes(store);
    if (!existing) return { ok: false, reason: "Data catatan di browser rusak, jadi catatan baru tidak disimpan agar yang lama tidak hilang. Ekspor catatan ini sebagai gantinya." };
    store.setItem(KEY, JSON.stringify([...existing.filter((n) => n.id !== note.id), note]));
    return { ok: true };
  } catch {
    return { ok: false, reason: "Penyimpanan browser penuh atau tidak tersedia. Ekspor catatan sebagai gantinya." };
  }
}

// Writes the card miss counts into one stored note. Never touches other notes, and never writes over unreadable data.
export function saveCardMisses(id: string, misses: number[], store: Store | null = defaultStore()): void {
  const notes = readNotes(store);
  if (!notes) return;
  const i = notes.findIndex((n) => n.id === id);
  const cards = i >= 0 ? sanitizeCards(notes[i].cards) : null;
  if (i < 0 || !cards) return;
  try { store?.setItem(KEY, JSON.stringify(notes.map((n, k) => (k === i ? { ...n, cards: withMisses(cards, misses) } : n)))); } catch { /* ignore */ }
}

export function exportMarkdown(note: Note, sections?: Section[] | null): string {
  const body = note.segments.map((s) =>
    s.unclear ? `**[${formatMinute(s.start)}]** ${UNCLEAR_LABEL}` : `**[${formatMinute(s.start)}]** ${s.en}${s.idn ? `\n\n${s.idn}` : ""}`,
  );
  const points = note.keyPoints.length
    ? ["## Poin Kunci", ...note.keyPoints.map((k) => `- ${k.text} (${formatMinute(k.start)})`)]
    : [];
  const parts = sections?.length
    ? ["## Ringkasan Per Bagian", ...sections.map((s) => `- **${s.title}** (${formatMinute(s.start)}) — ${s.summary}`)]
    : [];
  const valid = sanitizeCards(note.cards); // stored notes can be old or damaged
  const cards = valid
    ? ["## Kartu Belajar", ...valid.map((c) => `- **${c.front}** — ${c.back} (${formatMinute(c.start)})`)]
    : [];
  return [`# ${note.title}`, ...body, ...points, ...parts, ...cards].join("\n\n") + "\n";
}

// --- Backup: every note in one JSON file, and a careful way back in ---

export const BACKUP_MAX_BYTES = 20 * 1024 * 1024;
const BACKUP_APP = "englecture-buddy";
const NOT_A_BACKUP = "Berkas cadangan tidak dikenali. Pilih berkas yang dibuat tombol \"Cadangkan semua\".";

export const backupFileName = (now: Date = new Date()): string => `englecture-cadangan-${jakartaDay(now)}.json`;

export function buildBackup(notes: Note[], now: Date = new Date()): string {
  return JSON.stringify({ app: BACKUP_APP, version: 1, exportedAt: now.toISOString(), notes });
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const MAX_TEXT = 5000;
const MAX_BACKUP_NOTES = 500, MAX_KEY_POINTS = 50, MAX_CARDS = 10, MAX_POINT_CHARS = 1000, MAX_FRONT_CHARS = 120, MAX_BACK_CHARS = 300; // same limits the server uses for what it makes

function cleanSegment(v: unknown): Segment | null {
  if (!isObj(v) || !num(v.idx) || !num(v.start) || v.start < 0 || !num(v.end) || typeof v.en !== "string" || v.en.length > MAX_TEXT) return null;
  if (v.idn !== null && v.idn !== undefined && (typeof v.idn !== "string" || v.idn.length > MAX_TEXT)) return null;
  return { idx: v.idx, start: v.start, end: v.end, en: v.en, idn: typeof v.idn === "string" ? v.idn : null, unclear: v.unclear === true };
}

// Builds a clean Note from untrusted data (only known fields survive), or null when it cannot be used.
function cleanNote(v: unknown): Note | null {
  if (!isObj(v) || typeof v.id !== "string" || !v.id || v.id.length > 200) return null;
  if (typeof v.title !== "string" || typeof v.createdAt !== "string" || Number.isNaN(Date.parse(v.createdAt))) return null;
  if (!Array.isArray(v.segments) || v.segments.length > MAX_SEGMENTS) return null;
  const segments: Segment[] = [];
  for (const raw of v.segments) {
    const seg = cleanSegment(raw);
    if (!seg) return null;
    segments.push(seg);
  }
  const keyPoints: KeyPoint[] = Array.isArray(v.keyPoints)
    ? v.keyPoints.filter((k): k is KeyPoint => isObj(k) && typeof k.text === "string" && k.text.length <= MAX_POINT_CHARS && num(k.start)).slice(0, MAX_KEY_POINTS).map((k) => ({ text: k.text, start: k.start }))
    : [];
  const cards = sanitizeCards(Array.isArray(v.cards) ? v.cards.filter((c) => isObj(c) && typeof c.front === "string" && c.front.length <= MAX_FRONT_CHARS && typeof c.back === "string" && c.back.length <= MAX_BACK_CHARS) : null)?.slice(0, MAX_CARDS) ?? null;
  return { id: v.id, title: v.title.slice(0, 300), createdAt: v.createdAt, segments, keyPoints, ...(cards ? { cards } : {}) };
}

export function parseBackup(text: string): { ok: true; notes: Note[]; dropped: number } | { ok: false; reason: string } {
  let data: unknown;
  try { data = JSON.parse(text); } catch { return { ok: false, reason: NOT_A_BACKUP }; }
  if (!isObj(data) || data.app !== BACKUP_APP || !num(data.version) || !Array.isArray(data.notes)) return { ok: false, reason: NOT_A_BACKUP };
  if (data.notes.length > MAX_BACKUP_NOTES) return { ok: false, reason: NOT_A_BACKUP };
  if (data.version > 1) return { ok: false, reason: "Berkas cadangan ini dibuat oleh versi aplikasi yang lebih baru. Perbarui halaman lalu coba lagi." };
  if (data.version !== 1) return { ok: false, reason: NOT_A_BACKUP };
  const notes: Note[] = [];
  let dropped = 0;
  for (const raw of data.notes) {
    const n = cleanNote(raw);
    if (n) notes.push(n); else dropped++;
  }
  return { ok: true, notes, dropped };
}

// Adds notes that are not here yet. Notes with an id that already exists (or repeats in the file) are skipped, never overwritten.
export function restoreNotes(incoming: Note[], store: Store | null = defaultStore()): { ok: true; added: number; skipped: number } | { ok: false; reason: string } {
  const existing = readNotes(store);
  if (!existing) return { ok: false, reason: "Data catatan di browser rusak, jadi tidak ada yang dipulihkan agar yang lama tidak hilang." };
  const seen = new Set(existing.map((n) => n.id));
  const fresh: Note[] = [];
  for (const n of incoming) {
    if (seen.has(n.id)) continue;
    seen.add(n.id);
    fresh.push(n);
  }
  if (fresh.length === 0) return { ok: true, added: 0, skipped: incoming.length };
  try {
    if (!store) throw new Error("no storage");
    store.setItem(KEY, JSON.stringify([...existing, ...fresh]));
    return { ok: true, added: fresh.length, skipped: incoming.length - fresh.length };
  } catch {
    return { ok: false, reason: "Penyimpanan browser penuh atau tidak tersedia, jadi catatan tidak dipulihkan." };
  }
}
