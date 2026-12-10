import { describe, it, expect } from "vitest";
import { onRequestGet as quota } from "../functions/api/quota";
import { getQuota } from "../src/lib/api";
import { jakartaDay } from "../src/lib/limits";
import { fakeKV, json, makeEnv, withFetch } from "./_helpers";

const req = (code?: string) => new Request("http://x/api/quota", { method: "GET", headers: code ? { "x-access-code": code } : {} });
const key = () => `budget:${jakartaDay(new Date())}`;
const call = async (env = makeEnv({ DAILY_AUDIO_SECONDS_CAP: "25000" }), code = "kelas-d") => {
  const res = await quota({ request: req(code), env });
  return { res, body: await res.json() };
};

describe("GET /api/quota", () => {
  it("returns 401 without a code and with a wrong code", async () => {
    expect((await quota({ request: req(), env: makeEnv() })).status).toBe(401);
    expect((await quota({ request: req("salah"), env: makeEnv() })).status).toBe(401);
  });
  it("reports zero use when today's key does not exist", async () => {
    const { res, body } = await call();
    expect(res.status).toBe(200);
    expect(body).toEqual({ available: true, capSeconds: 25000, usedSeconds: 0, remainingSeconds: 25000 });
  });
  it("reports what the shared counter holds", async () => {
    const env = makeEnv({ DAILY_AUDIO_SECONDS_CAP: "25000" });
    await env.BUDGET.put(key(), "6000");
    expect((await call(env)).body).toEqual({ available: true, capSeconds: 25000, usedSeconds: 6000, remainingSeconds: 19000 });
  });
  it("clamps the remaining time to 0 when use overshoots the cap", async () => {
    const env = makeEnv({ DAILY_AUDIO_SECONDS_CAP: "25000" });
    await env.BUDGET.put(key(), "30000");
    expect((await call(env)).body).toEqual({ available: true, capSeconds: 25000, usedSeconds: 30000, remainingSeconds: 0 });
  });
  it("says available:false (status 200) when KV throws", async () => {
    const kv = { get: async () => { throw new Error("kv down"); }, put: async () => {} };
    const { res, body } = await call(makeEnv({ DAILY_AUDIO_SECONDS_CAP: "25000", BUDGET: kv }));
    expect(res.status).toBe(200);
    expect(body).toEqual({ available: false });
  });
  it("says available:false when the BUDGET binding is missing", async () => {
    expect((await call(makeEnv({ DAILY_AUDIO_SECONDS_CAP: "25000", BUDGET: undefined as any }))).body).toEqual({ available: false });
  });
  it("says available:false for a cap that is not a positive number", async () => {
    for (const cap of ["abc", "", "0", "-5"]) {
      expect((await call(makeEnv({ DAILY_AUDIO_SECONDS_CAP: cap }))).body).toEqual({ available: false });
    }
  });
  it("never writes to KV", async () => {
    const kv = fakeKV();
    await call(makeEnv({ DAILY_AUDIO_SECONDS_CAP: "25000", BUDGET: kv }));
    expect(kv._m.size).toBe(0);
  });
});

describe("getQuota", () => {
  const good = { available: true, capSeconds: 25000, usedSeconds: 5000, remainingSeconds: 20000 };
  it("returns the quota without the available flag and sends GET with the access code", async () => {
    const { result, calls } = await withFetch(async () => json(good), () => getQuota("kelas-d"));
    expect(result).toEqual({ capSeconds: 25000, usedSeconds: 5000, remainingSeconds: 20000 });
    expect(calls[0].url).toBe("/api/quota");
    expect((calls[0].init?.method ?? "GET").toUpperCase()).toBe("GET");
    expect(calls[0].init.headers["x-access-code"]).toBe("kelas-d");
  });
  it("returns null when the server says it is not available", async () => {
    expect((await withFetch(async () => json({ available: false }), () => getQuota("c"))).result).toBeNull();
  });
  it("returns null on 401 and on a network failure", async () => {
    expect((await withFetch(async () => json({ error: "Kode akses salah." }, 401), () => getQuota("c"))).result).toBeNull();
    expect((await withFetch(async () => { throw new Error("offline"); }, () => getQuota("c"))).result).toBeNull();
  });
  it("returns null when the body is not JSON", async () => {
    expect((await withFetch(async () => new Response("<html>404</html>", { status: 200 }), () => getQuota("c"))).result).toBeNull();
  });
  it("returns null when a number is missing, not a number or negative", async () => {
    for (const bad of [{ ...good, capSeconds: undefined }, { ...good, usedSeconds: "5" }, { ...good, remainingSeconds: -1 }, { ...good, capSeconds: null }]) {
      expect((await withFetch(async () => json(bad), () => getQuota("c"))).result).toBeNull();
    }
  });
});
