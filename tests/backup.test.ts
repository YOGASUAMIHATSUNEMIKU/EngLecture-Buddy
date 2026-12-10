import { describe, it, expect } from "vitest";
import { backupFileName, buildBackup, parseBackup, restoreNotes, listNotes } from "../src/lib/storage";
import type { Note } from "../src/lib/types";

const memStore = (initial?: string) => {
  const m = new Map<string, string>();
  if (initial !== undefined) m.set("englecture:notes", initial);
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), _m: m };
};
const seg = (idx: number) => ({ idx, start: idx * 10, end: idx * 10 + 5, en: `Sentence ${idx}.`, idn: `Kalimat ${idx}.`, unclear: false });
const mk = (id: string, extra: Record<string, unknown> = {}): Note => ({ id, title: `Kuliah ${id}`, createdAt: "2026-12-01T10:00:00Z", segments: [seg(0), seg(1)], keyPoints: [{ text: "Poin", start: 10 }], ...extra }) as Note;
const wrap = (notes: unknown, over: Record<string, unknown> = {}) => JSON.stringify({ app: "englecture-buddy", version: 1, exportedAt: "2026-12-04T00:00:00Z", notes, ...over });

describe("backup file", () => {
  it("is named after the Jakarta day", () => {
    expect(backupFileName(new Date("2026-12-04T00:30:00+07:00"))).toBe("englecture-cadangan-2026-12-04.json");
    expect(backupFileName(new Date("2026-12-03T23:30:00+07:00"))).toBe("englecture-cadangan-2026-12-03.json");
  });
  it("round-trips notes unchanged", () => {
    const notes = [mk("a"), mk("b", { cards: [{ front: "Array", back: "Tetap.", start: 10 }] })];
    const parsed = JSON.parse(buildBackup(notes, new Date("2026-12-04T05:00:00Z")));
    expect(parsed.app).toBe("englecture-buddy");
    expect(parsed.version).toBe(1);
    expect(parsed.exportedAt).toBe("2026-12-04T05:00:00.000Z");
    const back = parseBackup(buildBackup(notes));
    expect(back).toEqual({ ok: true, notes, dropped: 0 });
  });
});

describe("parseBackup", () => {
  it("rejects what is not a backup, with an Indonesian reason", () => {
    for (const bad of ["bukan json", "[]", "null", "5", wrap([], { app: "lain" }), wrap({}), JSON.stringify({ app: "englecture-buddy", version: 1 })]) {
      const r = parseBackup(bad);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toContain("Berkas cadangan tidak dikenali");
    }
  });
  it("rejects a newer version instead of guessing", () => {
    const r = parseBackup(wrap([mk("a")], { version: 2 }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain("lebih baru");
  });
  it("drops damaged notes and counts them, keeps the good ones", () => {
    const damaged = [{ title: "tanpa id", segments: [], keyPoints: [] }, mk("x", { segments: "rusak" }), mk("y", { segments: [{ ...seg(0), start: "nol" }] }), 5, null, mk("ok")];
    const r = parseBackup(wrap(damaged));
    expect(r).toEqual({ ok: true, notes: [mk("ok")], dropped: 5 });
  });
  it("cleans key points and cards, and removes unknown fields", () => {
    const dirty = { ...mk("a"), keyPoints: [{ text: "ok", start: 1 }, { text: 5 }, "x"], cards: [{ front: "A", back: "B", start: 1 }, { front: 1 }], evil: "<script>", __proto__: { polluted: true } };
    const r = parseBackup(wrap([dirty]));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.notes[0].keyPoints).toEqual([{ text: "ok", start: 1 }]);
      expect(r.notes[0].cards).toEqual([{ front: "A", back: "B", start: 1 }]);
      expect((r.notes[0] as any).evil).toBe(undefined);
      expect(({} as any).polluted).toBe(undefined);
    }
  });
  it("accepts a note whose translation is still missing and an unclear segment", () => {
    const n = mk("a", { segments: [{ idx: 0, start: 0, end: 5, en: "", idn: null, unclear: true }, { idx: 1, start: 5, end: 9, en: "Hi.", idn: null, unclear: false }] });
    expect(parseBackup(wrap([n]))).toEqual({ ok: true, notes: [n], dropped: 0 });
  });
});

describe("restoreNotes", () => {
  it("adds new notes, skips ids that already exist and duplicates inside the file, and never changes existing notes", () => {
    const existing = mk("a", { title: "Versi lokal" });
    const store = memStore(JSON.stringify([existing]));
    const r = restoreNotes([mk("a", { title: "Versi cadangan" }), mk("b"), mk("b"), mk("c")], store);
    expect(r).toEqual({ ok: true, added: 2, skipped: 2 });
    expect(listNotes(store).map((n) => n.id)).toEqual(["a", "b", "c"]);
    expect(listNotes(store)[0].title).toBe("Versi lokal");
  });
  it("does not touch unreadable stored data", () => {
    const store = memStore("{rusak");
    const r = restoreNotes([mk("a")], store);
    expect(r.ok).toBe(false);
    expect(store._m.get("englecture:notes")).toBe("{rusak");
  });
  it("reports a full or disabled storage without throwing", () => {
    const broken = { getItem: () => null, setItem: () => { throw new Error("Quota"); } };
    const r = restoreNotes([mk("a")], broken);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain("penuh");
  });
  it("restoring nothing changes nothing", () => {
    const store = memStore(JSON.stringify([mk("a")]));
    expect(restoreNotes([], store)).toEqual({ ok: true, added: 0, skipped: 0 });
    expect(listNotes(store)).toHaveLength(1);
  });
});

describe("restore stays small and clean (final review)", () => {
  it("rebuilds cards and key points from known fields only", () => {
    const dirty = mk("a", { cards: [{ front: "A", back: "B", start: 1, extra: "X".repeat(1000) }], keyPoints: [{ text: "ok", start: 1, extra: "Y" }] });
    const r = parseBackup(wrap([dirty]));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.notes[0].cards).toEqual([{ front: "A", back: "B", start: 1 }]);
      expect(r.notes[0].keyPoints).toEqual([{ text: "ok", start: 1 }]);
    }
  });
  it("drops over-long cards and key points and caps their counts", () => {
    const many = Array.from({ length: 60 }, (_, i) => ({ text: `p${i}`, start: i }));
    const cards = [{ front: "F".repeat(121), back: "b", start: 1 }, { front: "f", back: "B".repeat(301), start: 1 }, ...Array.from({ length: 15 }, (_, i) => ({ front: `c${i}`, back: "b", start: i }))];
    const r = parseBackup(wrap([mk("a", { keyPoints: [{ text: "T".repeat(1001), start: 1 }, ...many], cards })]));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.notes[0].keyPoints).toHaveLength(50);
      expect(r.notes[0].cards).toHaveLength(10);
      expect(r.notes[0].cards![0].front).toBe("c0");
    }
  });
  it("refuses a file with an absurd number of notes", () => {
    const r = parseBackup(wrap(Array.from({ length: 501 }, (_, i) => mk(`n${i}`))));
    expect(r.ok).toBe(false);
  });
});

describe("backup keeps card misses", () => {
  it("round-trips misses and clamps a wild value", () => {
    const cards = [{ front: "A", back: "B", start: 1, misses: 4 }, { front: "C", back: "D", start: 2, misses: 500 }, { front: "E", back: "F", start: 3 }];
    const r = parseBackup(buildBackup([mk("a", { cards })]));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.notes[0].cards).toEqual([cards[0], { ...cards[1], misses: 99 }, cards[2]]);
  });
});
