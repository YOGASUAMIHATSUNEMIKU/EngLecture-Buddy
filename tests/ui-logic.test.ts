import { describe, it, expect } from "vitest";
import { activeSegmentIdx, currentStep, filterSegments, formatSize, processStages, quotaBlock, quotaView } from "../src/lib/ui";
import type { Segment } from "../src/lib/types";

const seg = (idx: number, start: number, en: string, idn: string | null, unclear = false): Segment => ({ idx, start, end: start + 2, en, idn, unclear });

describe("currentStep", () => {
  it("is 1 while idle without a transcript, while reading and while transcribing", () => {
    expect(currentStep("idle", null)).toBe(1);
    expect(currentStep("read", null)).toBe(1);
    expect(currentStep("transcribe", null)).toBe(1);
  });
  it("is 2 while translating", () => {
    expect(currentStep("translate", [seg(0, 0, "a", null)])).toBe(2);
  });
  it("is 3 once every non-unclear segment is translated", () => {
    expect(currentStep("idle", [seg(0, 0, "a", "A"), seg(1, 3, "", null, true)])).toBe(3);
  });
  it("stays at 2 when translation failed and some segments are untranslated", () => {
    expect(currentStep("idle", [seg(0, 0, "a", "A"), seg(1, 3, "b", null)])).toBe(2);
  });
});

describe("processStages", () => {
  const labels = ["Membaca audio", "Mengubah suara menjadi teks", "Menerjemahkan"];
  it("always returns exactly three rows with the exact labels", () => {
    for (const p of ["idle", "read", "transcribe", "translate"] as const) expect(processStages(p).map((s) => s.label)).toEqual(labels);
  });
  it("maps each phase to done/active/queued", () => {
    expect(processStages("idle").map((s) => s.state)).toEqual(["queued", "queued", "queued"]);
    expect(processStages("read").map((s) => s.state)).toEqual(["active", "queued", "queued"]);
    expect(processStages("transcribe").map((s) => s.state)).toEqual(["done", "active", "queued"]);
    expect(processStages("translate").map((s) => s.state)).toEqual(["done", "done", "active"]);
  });
});

describe("filterSegments", () => {
  const segs = [seg(0, 0, "An array[0] is the first item", "Array[0] adalah item pertama"), seg(1, 5, "C++ is fast", "C++ itu cepat"), seg(2, 9, "", null, true), seg(3, 12, "Hello class", "Halo kelas")];
  it("treats special characters literally", () => {
    expect(filterSegments(segs, "array[0]").map((s) => s.idx)).toEqual([0]);
    expect(filterSegments(segs, "C++").map((s) => s.idx)).toEqual([1]);
    expect(() => filterSegments(segs, "(")).not.toThrow();
    expect(filterSegments(segs, "(")).toEqual([]);
  });
  it("is case-insensitive and matches the Indonesian text too", () => {
    expect(filterSegments(segs, "HELLO").map((s) => s.idx)).toEqual([3]);
    expect(filterSegments(segs, "kelas").map((s) => s.idx)).toEqual([3]);
  });
  it("returns every segment for an empty or blank query", () => {
    expect(filterSegments(segs, "")).toHaveLength(4);
    expect(filterSegments(segs, "  ")).toHaveLength(4);
  });
  it("drops unclear segments when searching", () => {
    expect(filterSegments(segs, "a").some((s) => s.unclear)).toBe(false);
  });
});

describe("formatSize", () => {
  it("uses one decimal and a decimal comma for MB", () => {
    expect(formatSize(44_870_000)).toBe("42,8 MB");
  });
  it("uses KB below one MB", () => {
    expect(formatSize(512 * 1024)).toBe("512 KB");
  });
});

describe("activeSegmentIdx", () => {
  const segs = [seg(0, 2, "a", "A"), seg(1, 10, "b", "B"), seg(2, 20, "c", "C")];
  it("picks the last segment starting at or before the time", () => {
    expect(activeSegmentIdx(segs, 10)).toBe(1);
    expect(activeSegmentIdx(segs, 15)).toBe(1);
    expect(activeSegmentIdx(segs, 99)).toBe(2);
  });
  it("falls back to the first segment before it starts, and null when empty", () => {
    expect(activeSegmentIdx(segs, 0)).toBe(0);
    expect(activeSegmentIdx([], 5)).toBeNull();
  });
});

describe("quotaView", () => {
  const q = (used: number) => ({ capSeconds: 25000, usedSeconds: used, remainingSeconds: Math.max(0, 25000 - used) });
  it("rounds minutes down and percent to the nearest whole number", () => {
    expect(quotaView(q(0))).toEqual({ percentUsed: 0, minutesLeft: 416, capMinutes: 416, level: "ok" });
    expect(quotaView(q(5000))).toEqual({ percentUsed: 20, minutesLeft: 333, capMinutes: 416, level: "ok" });
  });
  it("is ok above 20% left, low at exactly 20% and empty at 0", () => {
    expect(quotaView(q(19999)).level).toBe("ok");
    expect(quotaView(q(20000)).level).toBe("low");
    expect(quotaView(q(25000)).level).toBe("empty");
  });
  it("clamps an overshoot to 100% used and 0 minutes", () => {
    expect(quotaView(q(30000))).toEqual({ percentUsed: 100, minutesLeft: 0, capMinutes: 416, level: "empty" });
  });
});

describe("quotaBlock", () => {
  const ten = { capSeconds: 25000, usedSeconds: 24400, remainingSeconds: 600 };
  it("warns when the recording is longer than what is left", () => {
    // Ruling 2026-12-05: the old tail ("Coba lagi besok ...") is replaced on purpose by a reset time and next steps.
    const now = new Date("2026-12-05T10:00:00Z");
    expect(quotaBlock(ten, 1500, now)).toBe("Kuota hari ini tinggal ±10 menit, rekaman ini 25 menit. Kuota dihitung ulang pukul 00.00 WIB (±7 jam lagi). Sementara itu, pakai rekaman yang lebih pendek atau buka catatan tersimpan.");
  });
  it("lets a recording exactly as long as the remainder through", () => {
    expect(quotaBlock(ten, 600)).toBeNull();
  });
  it("never blocks when the quota is unknown", () => {
    expect(quotaBlock(null, 99999)).toBeNull();
  });
});
