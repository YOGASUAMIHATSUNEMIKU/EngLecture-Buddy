import { describe, it, expect } from "vitest";
import { cleanSegments } from "../src/lib/clean";
import { DEFAULT_GLOSSARY } from "../src/lib/glossary";
import type { RawSegment } from "../src/lib/types";

const seg = (text: string, start = 0, extra: Partial<RawSegment> = {}): RawSegment => ({ start, end: start + 2, text, ...extra });

describe("cleanSegments", () => {
  it("removes filler words but keeps the rest", () => {
    const [s] = cleanSegments([seg("Um, so you know, arrays are fixed in this case.")], DEFAULT_GLOSSARY);
    expect(s.en).not.toMatch(/\b(um|uh|you know|in this case)\b/i);
    expect(s.en).toContain("arrays are fixed");
  });

  it("re-capitalizes the first letter when a leading filler is removed", () => {
    const [s] = cleanSegments([seg("Um, hello class.")], DEFAULT_GLOSSARY);
    expect(s.en).toBe("Hello class.");
  });

  it("drops consecutive identical sentences, ignoring case and punctuation", () => {
    const out = cleanSegments([seg("Remember this.", 0), seg("remember this", 2), seg("Next topic.", 4)], DEFAULT_GLOSSARY);
    expect(out.map((s) => s.en)).toEqual(["Remember this.", "Next topic."]);
  });

  it("keeps identical sentences that are not consecutive", () => {
    const out = cleanSegments([seg("Loop.", 0), seg("Stack.", 2), seg("Loop.", 4)], DEFAULT_GLOSSARY);
    expect(out).toHaveLength(3);
  });

  it("normalizes 'Java script' to the glossary spelling", () => {
    const [s] = cleanSegments([seg("We write Java script today.")], DEFAULT_GLOSSARY);
    expect(s.en).toContain("JavaScript");
  });

  it("does not change capitalization of plain lowercase glossary terms", () => {
    const [s] = cleanSegments([seg("Array of items.")], DEFAULT_GLOSSARY);
    expect(s.en).toBe("Array of items.");
  });

  it("drops segments that are empty after filler removal (not marked unclear)", () => {
    const out = cleanSegments([seg("Um, uh."), seg("Real content.", 2)], DEFAULT_GLOSSARY);
    expect(out).toHaveLength(1);
    expect(out[0].unclear).toBe(false);
  });

  it("marks high no-speech probability as unclear with empty text (hallucination guard)", () => {
    const [s] = cleanSegments([seg("Thanks for watching", 0, { noSpeechProb: 0.9 })], DEFAULT_GLOSSARY);
    expect(s.unclear).toBe(true);
    expect(s.en).toBe("");
  });

  it("marks very low avgLogprob as unclear", () => {
    const [s] = cleanSegments([seg("mumble", 0, { avgLogprob: -1.5 })], DEFAULT_GLOSSARY);
    expect(s.unclear).toBe(true);
  });

  it("leaves normal segments clear and numbers idx from 0 with idn null", () => {
    const out = cleanSegments([seg("Hello class.", 10, { noSpeechProb: 0.01, avgLogprob: -0.2 }), seg("Next.", 12)], DEFAULT_GLOSSARY);
    expect(out.map((s) => s.idx)).toEqual([0, 1]);
    expect(out[0].unclear).toBe(false);
    expect(out[0].idn).toBeNull();
    expect(out[0].start).toBe(10);
  });
});
