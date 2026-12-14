import { describe, it, expect } from "vitest";
import { isFirstVisit, markTourSeen, TOUR_SEEN_KEY } from "../src/lib/firstRun";

const memStore = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("first visit", () => {
  it("is a first visit until the guide has been shown once", () => {
    const s = memStore();
    expect(isFirstVisit(s)).toBe(true);
    markTourSeen(s);
    expect(isFirstVisit(s)).toBe(false);
    expect(s.getItem(TOUR_SEEN_KEY)).toBe("1");
  });
  it("never opens the guide on its own when the browser cannot remember (it would come back every time)", () => {
    expect(isFirstVisit(null)).toBe(false);
    expect(isFirstVisit({ getItem: () => { throw new Error("blocked"); }, setItem: () => {} })).toBe(false);
  });
  it("marking the guide as seen never throws when storage refuses", () => {
    expect(() => markTourSeen(null)).not.toThrow();
    expect(() => markTourSeen({ getItem: () => null, setItem: () => { throw new Error("full"); } })).not.toThrow();
  });
});
