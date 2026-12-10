import { describe, it, expect } from "vitest";
import { cardMisses, currentCard, isFinished, repeat, sanitizeCards, startRun, understand, withMisses } from "../src/lib/cards";

describe("study queue", () => {
  it("starts with every card in order", () => {
    expect(startRun(3)).toEqual({ queue: [0, 1, 2], understood: 0, total: 3 });
    expect(currentCard(startRun(3))).toBe(0);
  });
  it("repeat moves the current card to the end", () => {
    expect(repeat(startRun(3))).toEqual({ queue: [1, 2, 0], understood: 0, total: 3 });
  });
  it("understand removes the current card and counts it", () => {
    expect(understand(startRun(3))).toEqual({ queue: [1, 2], understood: 1, total: 3 });
  });
  it("finishes after every card is understood, including a repeated one", () => {
    let r = startRun(3);
    r = understand(repeat(r)); // card 0 repeated, card 1 understood
    r = understand(r); // card 2
    expect(isFinished(r)).toBe(false);
    expect(currentCard(r)).toBe(0);
    r = understand(r);
    expect(isFinished(r)).toBe(true);
    expect(currentCard(r)).toBeNull();
    expect(r.understood).toBe(3);
  });
  it("does nothing on an empty queue", () => {
    const done = understand(understand(understand(startRun(3))));
    expect(understand(done)).toEqual(done);
    expect(repeat(done)).toEqual(done);
  });
  it("a run with no cards is finished at once", () => {
    expect(isFinished(startRun(0))).toBe(true);
  });
  it("never mutates the run it was given", () => {
    const r = startRun(3);
    repeat(r); understand(r);
    expect(r).toEqual({ queue: [0, 1, 2], understood: 0, total: 3 });
  });
});

describe("sanitizeCards", () => {
  it("returns null for anything that is not a usable list", () => {
    for (const v of ["rusak", null, undefined, {}, 5, [], [{ front: 1 }], [{ front: "x" }]]) expect(sanitizeCards(v)).toBeNull();
  });
  it("keeps only well-formed cards", () => {
    expect(sanitizeCards([{ front: "A", back: "B", start: 1 }, { front: "x" }, { front: "C", back: "D", start: -1 }, { front: "", back: "D", start: 1 }]))
      .toEqual([{ front: "A", back: "B", start: 1 }]);
  });
});

describe("study order by misses (spaced repetition, light)", () => {
  it("puts the most missed card first and keeps lecture order for ties", () => {
    expect(startRun(4, [0, 2, 0, 5]).queue).toEqual([3, 1, 0, 2]);
    expect(startRun(3, [1, 1, 1]).queue).toEqual([0, 1, 2]);
  });
  it("is the old lecture order without misses, with a short list, or with junk", () => {
    expect(startRun(3).queue).toEqual([0, 1, 2]);
    expect(startRun(3, []).queue).toEqual([0, 1, 2]);
    expect(startRun(3, [0, 4]).queue).toEqual([1, 0, 2]);
    expect(startRun(3, [NaN, -2, "x" as any]).queue).toEqual([0, 1, 2]);
  });
  it("still starts with understood 0 and the right total", () => {
    expect(startRun(3, [0, 0, 9])).toEqual({ queue: [2, 0, 1], understood: 0, total: 3 });
  });
});

describe("misses on saved cards", () => {
  const base = [{ front: "A", back: "B", start: 1 }, { front: "C", back: "D", start: 2 }];
  it("sanitizeCards keeps a positive whole number of misses and clamps it to 99", () => {
    expect(sanitizeCards([{ ...base[0], misses: 3 }, { ...base[1], misses: 150 }])).toEqual([{ ...base[0], misses: 3 }, { ...base[1], misses: 99 }]);
    expect(sanitizeCards([{ ...base[0], misses: 2.7 }])).toEqual([{ ...base[0], misses: 2 }]);
  });
  it("sanitizeCards drops zero, negative, non-numeric and infinite misses", () => {
    for (const misses of [0, -1, "3", NaN, Infinity, null, undefined, {}]) expect(sanitizeCards([{ ...base[0], misses }])).toEqual([base[0]]);
  });
  it("cardMisses lines the counts up with the cards (0 when absent)", () => {
    expect(cardMisses([{ ...base[0], misses: 2 }, base[1]])).toEqual([2, 0]);
    expect(cardMisses(null)).toEqual([]);
  });
  it("withMisses writes the counts back, omitting zeros, without mutating", () => {
    const out = withMisses(base, [0, 4]);
    expect(out).toEqual([base[0], { ...base[1], misses: 4 }]);
    expect("misses" in out[0]).toBe(false);
    expect(base).toEqual([{ front: "A", back: "B", start: 1 }, { front: "C", back: "D", start: 2 }]);
    expect(withMisses(base, [])).toEqual(base);
    expect(withMisses(base, [200, -1])).toEqual([{ ...base[0], misses: 99 }, base[1]]);
  });
});
