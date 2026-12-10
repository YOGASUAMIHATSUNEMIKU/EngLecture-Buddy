import { describe, it, expect } from "vitest";
import { saveNote, listNotes, deleteNote, exportMarkdown, saveCardMisses } from "../src/lib/storage";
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

describe("export of study cards", () => {
  const withCards: Note = { ...note, cards: [{ front: "Array", back: "Struktur data berukuran tetap.", start: 135 }] };
  it("adds a Kartu Belajar section after the key points", () => {
    const md = exportMarkdown(withCards);
    expect(md).toContain("## Kartu Belajar");
    expect(md).toContain("- **Array** — Struktur data berukuran tetap. (02:15)");
    expect(md.indexOf("## Poin Kunci") < md.indexOf("## Kartu Belajar")).toBe(true);
  });
  it("leaves the export unchanged for notes without cards or with an empty list", () => {
    const base = exportMarkdown(note);
    expect(base).not.toContain("Kartu Belajar");
    expect(exportMarkdown({ ...note, cards: [] })).toBe(base);
  });
  it("saves and lists cards with the note", () => {
    const store = memStore();
    saveNote(withCards, store);
    expect(listNotes(store)[0].cards).toEqual(withCards.cards);
  });
});

describe("export of notes with damaged cards (final review)", () => {
  it("does not throw and leaves out cards that are not well-formed", () => {
    for (const cards of ["abc", { length: 2 }, [null], [{ front: 1 }], [{ front: "x" }]]) {
      const md = exportMarkdown({ ...note, cards } as any);
      expect(md).not.toContain("Kartu Belajar");
      expect(md).not.toContain("undefined");
    }
  });
  it("keeps the valid cards of a partly damaged list", () => {
    const md = exportMarkdown({ ...note, cards: [null, { front: "Array", back: "Tetap.", start: 135 }] } as any);
    expect(md).toContain("- **Array** — Tetap. (02:15)");
  });
});

describe("saveCardMisses", () => {
  const cards = [{ front: "A", back: "B", start: 135 }, { front: "C", back: "D", start: 140 }];
  const withCards = (id: string): Note => ({ ...note, id, cards });
  it("writes the miss counts into the stored note and leaves other notes alone", () => {
    const store = memStore();
    saveNote(withCards("n1"), store); saveNote(withCards("n2"), store);
    saveCardMisses("n1", [0, 3], store);
    const [a, b] = listNotes(store);
    expect(a.cards).toEqual([cards[0], { ...cards[1], misses: 3 }]);
    expect(b.cards).toEqual(cards);
  });
  it("does nothing for an unknown note, a note without cards or unreadable storage", () => {
    const store = memStore();
    saveNote(note, store);
    saveCardMisses("zzz", [1], store);
    saveCardMisses("n1", [1], store);
    expect(listNotes(store)).toEqual([note]);
    const bad = { getItem: () => "{bad", setItem: () => { throw new Error("must not write over unreadable data"); } };
    saveCardMisses("n1", [1], bad);
  });
  it("never throws when storage refuses the write", () => {
    const store = memStore();
    saveNote(withCards("n1"), store);
    const full = { getItem: store.getItem, setItem: () => { throw new Error("QuotaExceededError"); } };
    saveCardMisses("n1", [1, 1], full);
  });
});
