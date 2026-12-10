import { describe, it, expect } from "vitest";
import { checkCode } from "../src/lib/api";
import { json, withFetch } from "./_helpers";

const good = { available: true, capSeconds: 25000, usedSeconds: 5000, remainingSeconds: 20000 };
const run = async (impl: (u: string, init: any) => Promise<Response>) => (await withFetch(impl, () => checkCode("kelas-d"))).result;

describe("checkCode", () => {
  it("401 means the code is wrong", async () => {
    expect(await run(async () => json({ error: "Kode akses salah." }, 401))).toEqual({ status: "wrong", quota: null });
  });
  it("200 means the code is right and carries the quota", async () => {
    expect(await run(async () => json(good))).toEqual({ status: "ok", quota: { capSeconds: 25000, usedSeconds: 5000, remainingSeconds: 20000 } });
  });
  it("200 with available:false or an unreadable body is still a right code, without a quota", async () => {
    expect(await run(async () => json({ available: false }))).toEqual({ status: "ok", quota: null });
    expect(await run(async () => new Response("<html></html>", { status: 200 }))).toEqual({ status: "ok", quota: null });
    expect(await run(async () => json({ ...good, usedSeconds: "x" }))).toEqual({ status: "ok", quota: null });
  });
  it("a 500 or a network failure is unknown, never wrong", async () => {
    expect(await run(async () => json({ error: "x" }, 500))).toEqual({ status: "unknown", quota: null });
    expect(await run(async () => { throw new Error("offline"); })).toEqual({ status: "unknown", quota: null });
  });
  it("sends GET /api/quota with the access code", async () => {
    const { calls } = await withFetch(async () => json(good), () => checkCode("kelas-d"));
    expect(calls[0].url).toBe("/api/quota");
    expect((calls[0].init?.method ?? "GET").toUpperCase()).toBe("GET");
    expect(calls[0].init.headers["x-access-code"]).toBe("kelas-d");
  });
});
