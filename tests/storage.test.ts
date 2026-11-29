import { describe, it, expect } from "vitest";
import { saveNote, listNotes, deleteNote, exportMarkdown } from "../src/lib/storage";
import type { Note } from "../src/lib/types";

const memStore = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

const note: Note = {
  id: "n1",
  title: "Kuliah Array",
  createdAt: "2026-11-29T10:00:00Z",
  segments: [
    { idx: 0, start: 135, end: 140, en: "An array is fixed.", idn: "Sebuah array berukuran tetap.", unclear: false },
    { idx: 1, start: 140, end: 150, en: "", idn: null, unclear: true },
  ],
  keyPoints: [{ text: "Array berukuran tetap", start: 135 }],
};

describe("storage", () => {
  it("saves a note and lists it back unchanged", () => {
    const store = memStore();
    expect(saveNote(note, store)).toEqual({ ok: true });
    expect(listNotes(store)).toEqual([note]);
  });

  it("reports a clear Indonesian reason instead of throwing when storage is full or disabled", () => {
    const broken = { getItem: () => null, setItem: () => { throw new Error("QuotaExceededError"); } };
    expect(saveNote(note, broken)).toEqual({ ok: false, reason: "Penyimpanan browser penuh atau tidak tersedia. Ekspor catatan sebagai gantinya." });
  });

  it("returns [] when stored data is corrupted or storage cannot be read", () => {
    const corrupt = { getItem: () => "{not json", setItem: () => {} };
    expect(listNotes(corrupt)).toEqual([]);
    const throwing = { getItem: () => { throw new Error("denied"); }, setItem: () => {} };
    expect(listNotes(throwing)).toEqual([]);
  });

  it("exports markdown with minutes, translation, unclear marker and key points", () => {
    const md = exportMarkdown(note);
    expect(md).toContain("# Kuliah Array");
    expect(md).toContain("**[02:15]**");
    expect(md).toContain("An array is fixed.");
    expect(md).toContain("Sebuah array berukuran tetap.");
    expect(md).toContain("[audio tidak jelas]");
    expect(md).toContain("## Poin Kunci");
    expect(md).toContain("Array berukuran tetap");
  });
});

describe("storage safety (review: Important 7)", () => {
  it("refuses to overwrite corrupted stored data (would silently lose every earlier note)", () => {
    const m = new Map<string, string>([["englecture:notes", "{bad json"]]);
    const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    const r = saveNote(note, store);
    expect(r.ok).toBe(false);
    expect(m.get("englecture:notes")).toBe("{bad json");
  });
  it("deleteNote removes only the chosen note", () => {
    const store = memStore();
    saveNote(note, store);
    saveNote({ ...note, id: "n2", title: "Lain" }, store);
    deleteNote("n1", store);
    expect(listNotes(store).map((n) => n.id)).toEqual(["n2"]);
  });
});
