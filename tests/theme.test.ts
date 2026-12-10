import { describe, it, expect } from "vitest";
import { THEME_KEY, readTheme, resolveTheme, saveTheme } from "../src/lib/theme";

const mem = (init: Record<string, string> = {}) => {
  const d: Record<string, string> = { ...init };
  return { getItem: (k: string) => d[k] ?? null, setItem: (k: string, v: string) => { d[k] = v; }, dump: () => d };
};

describe("resolveTheme", () => {
  it("a stored choice wins over the device setting", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });
  it("without a usable stored choice it follows the device", () => {
    expect(resolveTheme(null, true)).toBe("dark");
    expect(resolveTheme(null, false)).toBe("light");
    for (const junk of ["", "blue", "DARK", "null", "1"]) expect(resolveTheme(junk, true)).toBe("dark");
  });
});

describe("readTheme and saveTheme", () => {
  it("round-trips under englecture:theme", () => {
    const s = mem();
    expect(readTheme(s)).toBe(null);
    saveTheme("dark", s);
    expect(s.dump()).toEqual({ "englecture:theme": "dark" });
    expect(THEME_KEY).toBe("englecture:theme");
    expect(readTheme(s)).toBe("dark");
  });
  it("never throws when storage is missing, blocked or full", () => {
    const blocked = { getItem: () => { throw new Error("SecurityError"); }, setItem: () => { throw new Error("QuotaExceededError"); } };
    expect(readTheme(blocked)).toBe(null);
    expect(readTheme(null)).toBe(null);
    saveTheme("light", blocked);
    saveTheme("light", null);
  });
});
