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
