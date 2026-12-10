import { describe, it, expect } from "vitest";
import { parseAnswer, parseInline } from "../src/lib/answer";
import { buildChatPrompt } from "../functions/api/_prompts";

describe("parseAnswer", () => {
  it("keeps a one-line answer as one paragraph", () => {
    expect(parseAnswer("Array ukurannya tetap.")).toEqual([{ kind: "p", text: "Array ukurannya tetap." }]);
  });
  it("splits paragraphs on line breaks and ignores blank lines", () => {
    expect(parseAnswer("Satu.\n\n  Dua.  \n")).toEqual([{ kind: "p", text: "Satu." }, { kind: "p", text: "Dua." }]);
  });
  it("groups numbered lines into an ordered list", () => {
    expect(parseAnswer("Bagian pidato:\n1. Pembuka\n2) Isi\n3. Penutup")).toEqual([
      { kind: "p", text: "Bagian pidato:" },
      { kind: "ol", items: ["Pembuka", "Isi", "Penutup"] },
    ]);
  });
  it("groups dash, star and bullet lines into a bullet list", () => {
    expect(parseAnswer("- a\n* b\n• c")).toEqual([{ kind: "ul", items: ["a", "b", "c"] }]);
  });
  it("starts a new list when the kind changes and handles Windows line breaks", () => {
    expect(parseAnswer("1. a\r\n- b")).toEqual([{ kind: "ol", items: ["a"] }, { kind: "ul", items: ["b"] }]);
  });
  it("returns no blocks for empty text", () => {
    expect(parseAnswer("  \n ")).toEqual([]);
  });
  it("never produces markup: angle brackets stay plain text", () => {
    expect(parseAnswer("<b>x</b>")).toEqual([{ kind: "p", text: "<b>x</b>" }]);
  });
});

describe("parseInline", () => {
  it("turns **x** into bold parts and leaves the rest plain", () => {
    expect(parseInline("The **Body** itu isi")).toEqual([{ bold: false, text: "The " }, { bold: true, text: "Body" }, { bold: false, text: " itu isi" }]);
  });
  it("leaves unmatched asterisks alone", () => {
    expect(parseInline("a ** b")).toEqual([{ bold: false, text: "a ** b" }]);
  });
});

describe("chat prompt style rules", () => {
  const p = buildChatPrompt([{ start: 0, en: "Hi." }], "Apa saja istilahnya?");
  it("asks for no greeting, one list item per line, and a stated assumption for ambiguous questions", () => {
    expect(p).toContain("tanpa sapaan");
    expect(p).toContain("satu butir per baris");
    expect(p).toContain("asumsi");
  });
});
