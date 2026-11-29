import { describe, it, expect } from "vitest";
import { jakartaDay, canUpload, recordUpload } from "../src/lib/limits";
import { MAX_UPLOADS_PER_DAY } from "../src/config";

const memStore = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("limits", () => {
  it("jakartaDay uses the Asia/Jakarta calendar day", () => {
    expect(jakartaDay(new Date("2026-11-29T20:00:00Z"))).toBe("2026-11-30");
    expect(jakartaDay(new Date("2026-11-29T10:00:00Z"))).toBe("2026-11-29");
  });
  it("allows uploads up to the daily limit, then blocks", () => {
    const s = memStore(); const now = new Date("2026-11-29T10:00:00Z");
    for (let i = 0; i < MAX_UPLOADS_PER_DAY; i++) { expect(canUpload(s, now)).toBe(true); recordUpload(s, now); }
    expect(canUpload(s, now)).toBe(false);
  });
  it("resets on a new day", () => {
    const s = memStore();
    for (let i = 0; i < MAX_UPLOADS_PER_DAY; i++) recordUpload(s, new Date("2026-11-29T10:00:00Z"));
    expect(canUpload(s, new Date("2026-11-30T10:00:00Z"))).toBe(true);
  });
  it("never blocks when storage is unavailable or corrupt", () => {
    expect(canUpload(null, new Date())).toBe(true);
    expect(canUpload({ getItem: () => "{bad", setItem: () => {} }, new Date())).toBe(true);
  });
});
