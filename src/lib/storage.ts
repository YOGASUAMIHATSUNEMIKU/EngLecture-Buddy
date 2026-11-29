import { UNCLEAR_LABEL } from "../config";
import { formatMinute } from "./format";
import type { Note } from "./types";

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

export function exportMarkdown(note: Note): string {
  const body = note.segments.map((s) =>
    s.unclear ? `**[${formatMinute(s.start)}]** ${UNCLEAR_LABEL}` : `**[${formatMinute(s.start)}]** ${s.en}${s.idn ? `\n\n${s.idn}` : ""}`,
  );
  const points = note.keyPoints.length
    ? ["## Poin Kunci", ...note.keyPoints.map((k) => `- ${k.text} (${formatMinute(k.start)})`)]
    : [];
  return [`# ${note.title}`, ...body, ...points].join("\n\n") + "\n";
}
