import { describe, it, expect } from "vitest";
import { onRequestPost } from "../functions/api/transcribe";
import { makeEnv, withFetch, json } from "./_helpers";

function request(code: string | null, offset = "0", duration = "300") {
  const form = new FormData();
  form.set("file", new Blob([new Uint8Array(10)], { type: "audio/wav" }), "chunk.wav");
  form.set("offset", offset);
  form.set("durationSeconds", duration);
  return new Request("http://x/api/transcribe", { method: "POST", headers: code ? { "x-access-code": code } : {}, body: form });
}

const groq = () => json({ segments: [{ start: 1, end: 3, text: " Hello", no_speech_prob: 0.01, avg_logprob: -0.2 }] });

describe("POST /api/transcribe", () => {
  it("shifts timestamps by offset, trims text and maps Whisper metrics", async () => {
    const { result, calls } = await withFetch(async () => groq(), () => onRequestPost({ request: request("kelas-d", "300"), env: makeEnv() }));
    const body = await result.json();
    expect(body.segments).toEqual([{ start: 301, end: 303, text: "Hello", noSpeechProb: 0.01, avgLogprob: -0.2 }]);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toContain("api.groq.com");
  });

  it("rejects a request without the access code and never calls Groq", async () => {
    const { result, calls } = await withFetch(async () => groq(), () => onRequestPost({ request: request(null), env: makeEnv() }));
    expect(result.status).toBe(401);
    expect(calls).toHaveLength(0);
  });

  it("returns 429 with the daily-limit message when the budget is spent, without calling Groq", async () => {
    const env = makeEnv({ DAILY_AUDIO_SECONDS_CAP: "100" });
    const { result, calls } = await withFetch(async () => groq(), () => onRequestPost({ request: request("kelas-d", "0", "300"), env }));
    expect(result.status).toBe(429);
    expect((await result.json()).error).toBe("Batas pemakaian harian kelas sudah tercapai. Coba lagi besok.");
    expect(calls).toHaveLength(0);
  });

  it("returns a 502 Indonesian error when Groq fails", async () => {
    const { result } = await withFetch(async () => new Response("boom", { status: 500 }), () => onRequestPost({ request: request("kelas-d"), env: makeEnv() }));
    expect(result.status).toBe(502);
    expect((await result.json()).error).toBe("Transkripsi gagal. Coba lagi.");
  });
});

describe("POST /api/transcribe hardening (review: Critical 1)", () => {
  const post = (r: Request, env = makeEnv()) => withFetch(async () => groq(), () => onRequestPost({ request: r, env }));

  it("rejects invalid durationSeconds (NaN, 0, negative, too long) without calling Groq or touching the budget", async () => {
    for (const d of ["NaN", "0", "-5", "5000", ""]) {
      const env = makeEnv();
      const { result, calls } = await post(request("kelas-d", "0", d), env);
      expect(result.status).toBe(400);
      expect(calls).toHaveLength(0);
      expect([...(env.BUDGET as any)._m.keys()]).toHaveLength(0);
    }
  });

  it("rejects an oversized audio chunk", async () => {
    const form = new FormData();
    form.set("file", new Blob([new Uint8Array(13 * 1024 * 1024)]), "chunk.wav");
    form.set("offset", "0"); form.set("durationSeconds", "300");
    const req = new Request("http://x/api/transcribe", { method: "POST", headers: { "x-access-code": "kelas-d" }, body: form });
    const { result, calls } = await post(req);
    expect(result.status).toBe(413);
    expect((await result.json()).error).toBe("Potongan audio terlalu besar.");
    expect(calls).toHaveLength(0);
  });

  it("returns 400 JSON (not a crash) for a non-multipart body", async () => {
    const req = new Request("http://x/api/transcribe", { method: "POST", headers: { "x-access-code": "kelas-d" }, body: "plain" });
    const { result } = await post(req);
    expect(result.status).toBe(400);
    expect((await result.json()).error).toBe("Permintaan tidak valid.");
  });

  it("refunds the budget when Groq fails", async () => {
    const env = makeEnv({ DAILY_AUDIO_SECONDS_CAP: "1000" });
    const { result } = await withFetch(async () => new Response("boom", { status: 500 }), () => onRequestPost({ request: request("kelas-d", "0", "300"), env }));
    expect(result.status).toBe(502);
    const day = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
    expect(await env.BUDGET.get(`budget:${day}`)).toBe("0");
  });

  it("maps a Groq 429 to a clear Indonesian message with status 429", async () => {
    const { result } = await withFetch(async () => new Response("slow down", { status: 429 }), () => onRequestPost({ request: request("kelas-d"), env: makeEnv() }));
    expect(result.status).toBe(429);
    expect((await result.json()).error).toBe("Layanan transkripsi sedang penuh. Coba lagi beberapa menit lagi.");
  });
});
