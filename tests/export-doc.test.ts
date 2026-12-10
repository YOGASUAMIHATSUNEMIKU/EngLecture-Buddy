import { describe, it, expect } from "vitest";
import { docFileName, escapeHtml, exportHtml } from "../src/lib/exportDoc";
import { exportMarkdown } from "../src/lib/storage";
import type { Note } from "../src/lib/types";

const note = (extra: Partial<Note> = {}): Note => ({
  id: "n1", title: "Kuliah 1", createdAt: "2026-12-05T10:00:00Z",
  segments: [
    { idx: 0, start: 1, end: 3, en: "Hello class.", idn: "Halo kelas.", unclear: false },
    { idx: 1, start: 135, end: 140, en: "An array is fixed.", idn: "Array tetap.", unclear: false },
  ],
  keyPoints: [], ...extra,
});

describe("escapeHtml", () => {
  it("escapes the five characters that can break out of text or attributes", () => {
    expect(escapeHtml(`<a href="x" onclick='y'>&`)).toBe("&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;");
  });
});

describe("exportHtml", () => {
  it("is a complete utf-8 Indonesian page with the title in <title> and <h1>", () => {
    const html = exportHtml(note());
    expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(html).toContain('<html lang="id">');
    expect(html).toContain('<meta charset="utf-8">');
    expect(html).toContain("<title>Kuliah 1</title>");
    expect(html).toContain("<h1>Kuliah 1</h1>");
  });
  it("lists every segment with its minute, English and Indonesian", () => {
    const html = exportHtml(note());
    expect(html).toContain("<td>00:01</td><td>Hello class.</td><td>Halo kelas.</td>");
    expect(html).toContain("<td>02:15</td><td>An array is fixed.</td><td>Array tetap.</td>");
    expect(html).toContain("<th>Menit</th><th>English</th><th>Indonesia</th>");
  });
  it("shows the unclear label for unclear audio and an empty cell for a missing translation", () => {
    const html = exportHtml(note({ segments: [
      { idx: 0, start: 5, end: 8, en: "mumble", idn: null, unclear: true },
      { idx: 1, start: 9, end: 12, en: "Plain.", idn: null, unclear: false },
    ] }));
    expect(html).toContain("<td>00:05</td><td>[audio tidak jelas]</td><td></td>");
    expect(html).not.toContain("mumble");
    expect(html).toContain("<td>00:09</td><td>Plain.</td><td></td>");
  });
  it("escapes every piece of user text so a lecture can never inject markup", () => {
    const evil = "<script>alert(1)</script>";
    const html = exportHtml(note({
      title: evil,
      segments: [{ idx: 0, start: 0, end: 1, en: `a < b & "c"`, idn: "<img src=x onerror=1>", unclear: false }],
      keyPoints: [{ text: evil, start: 1 }],
      cards: [{ front: evil, back: "<b>x</b>", start: 2 }],
    }), [{ title: evil, summary: "<i>s</i>", start: 3 }]);
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<b>x");
    expect(html).not.toContain("<i>s");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain("a &lt; b &amp; &quot;c&quot;");
  });
  it("adds key points, section summaries and cards only when there are some", () => {
    const bare = exportHtml(note());
    for (const h of ["Poin Kunci", "Ringkasan Per Bagian", "Kartu Belajar"]) expect(bare).not.toContain(h);
    const full = exportHtml(note({ keyPoints: [{ text: "Array tetap", start: 135 }], cards: [{ front: "Array", back: "Tetap.", start: 135 }] }), [{ title: "Pembuka", summary: "Perkenalan.", start: 1 }]);
    expect(full).toContain("<h2>Poin Kunci</h2>");
    expect(full).toContain("<li>Array tetap (02:15)</li>");
    expect(full).toContain("<h2>Ringkasan Per Bagian</h2>");
    expect(full).toContain("<li><strong>Pembuka</strong> (00:01) — Perkenalan.</li>");
    expect(full).toContain("<h2>Kartu Belajar</h2>");
    expect(full).toContain("<li><strong>Array</strong> — Tetap. (02:15)</li>");
    expect(exportHtml(note(), [])).not.toContain("Ringkasan Per Bagian");
    expect(exportHtml(note(), null)).not.toContain("Ringkasan Per Bagian");
  });
  it("ignores damaged stored cards instead of failing, and never prints miss counts", () => {
    expect(() => exportHtml(note({ cards: "rusak" as any }))).not.toThrow();
    expect(exportHtml(note({ cards: [{ front: 1 } as any] }))).not.toContain("Kartu Belajar");
    const withMisses = exportHtml(note({ cards: [{ front: "A", back: "B", start: 1, misses: 42 }] }));
    expect(withMisses).toContain("<strong>A</strong>");
    expect(withMisses).not.toContain("42");
  });
});

describe("docFileName", () => {
  it("keeps a normal title, strips characters files cannot have, and falls back to catatan", () => {
    expect(docFileName("Kuliah 1", "doc")).toBe("Kuliah 1.doc");
    expect(docFileName('a/b\\c:d*e?f"g<h>i|j', "doc")).toBe("abcdefghij.doc");
    expect(docFileName("   ", "doc")).toBe("catatan.doc");
    expect(docFileName("../..", "doc")).toBe("catatan.doc");
  });
  it("shortens a very long title", () => {
    expect(docFileName("x".repeat(500), "doc").length).toBe(100 + 4);
  });
});

describe("exportMarkdown with section summaries", () => {
  it("adds them between key points and cards when given, and not otherwise", () => {
    const n = note({ keyPoints: [{ text: "K", start: 1 }], cards: [{ front: "A", back: "B", start: 1 }] });
    expect(exportMarkdown(n)).not.toContain("Ringkasan Per Bagian");
    const md = exportMarkdown(n, [{ title: "Pembuka", summary: "Perkenalan.", start: 1 }]);
    expect(md).toContain("## Ringkasan Per Bagian\n\n- **Pembuka** (00:01) — Perkenalan.");
    expect(md.indexOf("## Poin Kunci") < md.indexOf("## Ringkasan Per Bagian")).toBe(true);
    expect(md.indexOf("## Ringkasan Per Bagian") < md.indexOf("## Kartu Belajar")).toBe(true);
    expect(exportMarkdown(n, [])).toBe(exportMarkdown(n));
  });
});
