import { describe, it, expect } from "vitest";
import { checkAccess, consumeBudget, refundBudget, safeEqual } from "../functions/api/_shared";
import { makeEnv } from "./_helpers";

const req = (code?: string) => new Request("http://x/api", { method: "POST", headers: code ? { "x-access-code": code } : {} });

describe("checkAccess", () => {
  it("returns null when the code matches", () => {
    expect(checkAccess(req("kelas-d"), makeEnv())).toBeNull();
  });
  it("returns 401 with an Indonesian message for a wrong code", async () => {
    const res = checkAccess(req("salah"), makeEnv())!;
    expect(res.status).toBe(401);
    expect((await res.json()).error).toBe("Kode akses salah.");
  });
  it("returns 401 when the code is missing", () => {
    expect(checkAccess(req(), makeEnv())!.status).toBe(401);
  });
});

describe("consumeBudget", () => {
  it("allows spending up to the cap and refuses beyond it without counting the refused amount", async () => {
    const env = makeEnv({ DAILY_AUDIO_SECONDS_CAP: "100" });
    const day = new Date("2026-11-29T10:00:00Z");
    expect(await consumeBudget(env, 60, day)).toBe(true);
    expect(await consumeBudget(env, 60, day)).toBe(false);
    expect(await env.BUDGET.get("budget:2026-11-29")).toBe("60");
  });
  it("starts a fresh counter on a new day", async () => {
    const env = makeEnv({ DAILY_AUDIO_SECONDS_CAP: "100" });
    await consumeBudget(env, 100, new Date("2026-11-29T10:00:00Z"));
    expect(await consumeBudget(env, 100, new Date("2026-11-30T10:00:00Z"))).toBe(true);
  });
});

describe("safeEqual", () => {
  it("compares strings of equal and different length correctly", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "ab")).toBe(false);
    expect(safeEqual("", "")).toBe(true);
  });
});

describe("consumeBudget hardening (review: Critical 1)", () => {
  it("refuses NaN, zero, negative and infinite amounts without writing", async () => {
    const env = makeEnv({ DAILY_AUDIO_SECONDS_CAP: "100" });
    for (const bad of [NaN, 0, -50, Infinity]) expect(await consumeBudget(env, bad)).toBe(false);
    expect(await env.BUDGET.get(`budget:${new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" })}`)).toBeNull();
  });
  it("a poisoned counter value in KV does not disable the cap", async () => {
    const env = makeEnv({ DAILY_AUDIO_SECONDS_CAP: "100" });
    const day = new Date("2026-11-29T10:00:00Z");
    await env.BUDGET.put("budget:2026-11-29", "NaN");
    expect(await consumeBudget(env, 60, day)).toBe(true);
    expect(await consumeBudget(env, 60, day)).toBe(false);
  });
  it("uses the Asia/Jakarta calendar day (03:00 WIB on the 30th is already the 30th)", async () => {
    const env = makeEnv({ DAILY_AUDIO_SECONDS_CAP: "100" });
    await consumeBudget(env, 10, new Date("2026-11-29T20:00:00Z"));
    expect(await env.BUDGET.get("budget:2026-11-30")).toBe("10");
  });
  it("does not throw and lets the request through when KV writes fail (soft cap)", async () => {
    const env = makeEnv({ DAILY_AUDIO_SECONDS_CAP: "100", BUDGET: { get: async () => null, put: async () => { throw new Error("429"); } } });
    expect(await consumeBudget(env, 10)).toBe(true);
  });
});

describe("refundBudget", () => {
  it("gives seconds back but never goes below zero", async () => {
    const env = makeEnv({ DAILY_AUDIO_SECONDS_CAP: "1000" });
    const day = new Date("2026-11-29T10:00:00Z");
    await consumeBudget(env, 300, day);
    await refundBudget(env, 100, day);
    expect(await env.BUDGET.get("budget:2026-11-29")).toBe("200");
    await refundBudget(env, 999, day);
    expect(await env.BUDGET.get("budget:2026-11-29")).toBe("0");
  });
});
