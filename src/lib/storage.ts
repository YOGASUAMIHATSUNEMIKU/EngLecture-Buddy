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

export function listNotes(store: Store | null = defaultStore()): Note[] {
  try {
    const raw = store?.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveNote(note: Note, store: Store | null = defaultStore()): { ok: true } | { ok: false; reason: string } {
  try {
    if (!store) throw new Error("no storage");
    const others = listNotes(store).filter((n) => n.id !== note.id);
    store.setItem(KEY, JSON.stringify([...others, note]));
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
