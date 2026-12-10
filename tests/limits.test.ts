import { describe, it, expect } from "vitest";
import { jakartaDay, canUpload, recordUpload, resetHint } from "../src/lib/limits";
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

describe("resetHint", () => {
  it("counts hours until the next Jakarta midnight", () => {
    expect(resetHint(new Date("2026-12-05T10:00:00Z"))).toBe("±7 jam lagi");
  });
  it("switches to minutes in the last hour", () => {
    expect(resetHint(new Date("2026-12-05T16:30:00Z"))).toBe("±30 menit lagi");
  });
  it("shows 1 hour at exactly 23:00 WIB and 1 minute for the last seconds", () => {
    expect(resetHint(new Date("2026-12-05T16:00:00Z"))).toBe("±1 jam lagi");
    expect(resetHint(new Date("2026-12-05T16:59:30Z"))).toBe("±1 menit lagi");
  });
  it("uses the Jakarta day, not the UTC day (17:00 UTC is already tomorrow in Jakarta)", () => {
    expect(resetHint(new Date("2026-12-05T17:00:00Z"))).toBe("±24 jam lagi");
  });
});
