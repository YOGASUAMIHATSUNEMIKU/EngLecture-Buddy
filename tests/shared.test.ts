import { describe, it, expect } from "vitest";
import { checkAccess, consumeBudget } from "../functions/api/_shared";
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
