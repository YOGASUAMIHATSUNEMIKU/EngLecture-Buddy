import { describe, it, expect } from "vitest";
import { buildReport } from "../src/lib/report";

const base = { version: "2026-12-05 06:00 UTC", now: new Date("2026-12-05T10:30:00Z"), userAgent: "Mozilla/5.0 (Linux; Android 14) Chrome/130", width: 390, height: 844, phase: "idle" as const, errors: [] as (string | null)[], quota: null };

describe("buildReport", () => {
  it("lists version, Jakarta time, browser, screen and phase, one per line", () => {
    const r = buildReport(base);
    expect(r.split("\n")[0]).toBe("EngLecture Buddy: info masalah");
    expect(r).toContain("Versi: 2026-12-05 06:00 UTC");
    expect(r).toContain("Waktu: 2026-12-05 17:30 WIB");
    expect(r).toContain("Browser: Mozilla/5.0 (Linux; Android 14) Chrome/130");
    expect(r).toContain("Layar: 390 x 844");
    expect(r).toContain("Tahap: menunggu");
  });
  it("names each phase in words", () => {
    expect(buildReport({ ...base, phase: "read" })).toContain("Tahap: membaca audio");
    expect(buildReport({ ...base, phase: "transcribe" })).toContain("Tahap: transkripsi");
    expect(buildReport({ ...base, phase: "translate" })).toContain("Tahap: terjemahan");
  });
  it("says there is no error, or lists the visible ones", () => {
    expect(buildReport(base)).toContain("Pesan kesalahan: tidak ada");
    expect(buildReport({ ...base, errors: [null, null] })).toContain("Pesan kesalahan: tidak ada");
    const r = buildReport({ ...base, errors: ["Koneksi putus.", null, "Kuota habis."] });
    expect(r).toContain("Pesan kesalahan:\n- Koneksi putus.\n- Kuota habis.");
  });
  it("shortens long text so the report stays small", () => {
    const r = buildReport({ ...base, userAgent: "u".repeat(900), errors: ["e".repeat(900), "a", "b", "c", "d", "f", "g"] });
    expect(r.includes("u".repeat(301))).toBe(false);
    expect(r.includes("e".repeat(301))).toBe(false);
    expect(r).toContain("- d");
    expect(r.includes("- f")).toBe(false); // at most five messages
  });
  it("adds the quota line only when the quota is known", () => {
    expect(buildReport(base).includes("Kuota")).toBe(false);
    expect(buildReport({ ...base, quota: { capSeconds: 25000, usedSeconds: 24400, remainingSeconds: 600 } })).toContain("Kuota audio hari ini: sisa ±10 menit dari 416 menit");
  });
  it("never carries anything beyond its own fields (no access code, no lecture text)", () => {
    const r = buildReport({ ...base, code: "kelas-rahasia", transcript: "An array is fixed." } as any);
    expect(r.includes("kelas-rahasia")).toBe(false);
    expect(r.includes("array")).toBe(false);
  });
  it("tells the reader what is and is not in it", () => {
    expect(buildReport(base)).toContain("Tidak memuat isi rekaman atau kode akses.");
  });
});
