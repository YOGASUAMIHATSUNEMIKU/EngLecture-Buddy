import { describe, it, expect } from "vitest";
import { DEFAULT_GLOSSARY, parseTerms, loadExtraTerms, saveExtraTerms, allTerms } from "../src/lib/glossary";

const memStore = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("user glossary (spec 5.7a)", () => {
  it("parses comma/newline separated terms, trims, dedupes and drops empties", () => {
    expect(parseTerms(" pointer, Heap\npointer,, ")).toEqual(["pointer", "Heap"]);
  });
  it("limits term length and count", () => {
    expect(parseTerms("x".repeat(51))).toEqual([]);
    expect(parseTerms(Array.from({ length: 80 }, (_, i) => "t" + i).join(","))).toHaveLength(50);
  });
  it("saves and loads, tolerating corrupt storage", () => {
    const s = memStore();
    saveExtraTerms(["pointer"], s);
    expect(loadExtraTerms(s)).toEqual(["pointer"]);
    expect(loadExtraTerms({ getItem: () => "{bad", setItem: () => {} })).toEqual([]);
    expect(loadExtraTerms(null)).toEqual([]);
  });
  it("allTerms merges defaults and extras without duplicates (case-insensitive)", () => {
    const all = allTerms(["pointer", "ARRAY"]);
    expect(all).toContain("pointer");
    expect(all.filter((t) => t.toLowerCase() === "array")).toHaveLength(1);
    expect(DEFAULT_GLOSSARY.every((t) => all.includes(t))).toBe(true);
  });
});
