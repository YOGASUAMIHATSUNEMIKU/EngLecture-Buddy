import { describe, it, expect } from "vitest";
import { validateTranslations } from "../functions/api/_guards";
import { buildTranslatePrompt } from "../functions/api/_prompts";
import { onRequestPost } from "../functions/api/translate";
import { translateSegments } from "../src/lib/api";
import type { Segment } from "../src/lib/types";
import { makeEnv, withFetch, json } from "./_helpers";

const gemini = (text: string) => json({ candidates: [{ content: { parts: [{ text }] } }] });

describe("validateTranslations", () => {
  const input = [{ idx: 0 }, { idx: 1 }];
  it("accepts a complete, correct output", () => {
    const out = [{ idx: 1, idn: "b" }, { idx: 0, idn: "a" }];
    expect(validateTranslations(input, out).map((t) => t.idx).sort()).toEqual([0, 1]);
  });
  it("rejects a missing idx", () => {
    expect(() => validateTranslations(input, [{ idx: 0, idn: "a" }])).toThrow("Terjemahan tidak lengkap");
  });
  it("rejects an extra idx", () => {
    expect(() => validateTranslations(input, [{ idx: 0, idn: "a" }, { idx: 1, idn: "b" }, { idx: 2, idn: "c" }])).toThrow("Terjemahan tidak lengkap");
  });
  it("rejects non-array output", () => {
    expect(() => validateTranslations(input, { idx: 0 })).toThrow("Terjemahan tidak lengkap");
  });
  it("rejects a non-string translation", () => {
    expect(() => validateTranslations(input, [{ idx: 0, idn: 5 }, { idx: 1, idn: "b" }])).toThrow("Terjemahan tidak lengkap");
  });
});

describe("buildTranslatePrompt", () => {
  it("lists glossary terms as not-to-translate and includes each sentence with its idx", () => {
    const p = buildTranslatePrompt([{ idx: 7, en: "An array is fixed." }], ["array", "loop"]);
    expect(p).toContain("array");
    expect(p).toContain("loop");
    expect(p).toContain("\"idx\":7");
    expect(p).toContain("An array is fixed.");
  });
});

const body = (segments: { idx: number; en: string }[]) =>
  new Request("http://x/api/translate", { method: "POST", headers: { "x-access-code": "kelas-d" }, body: JSON.stringify({ segments, glossary: ["array"] }) });

describe("POST /api/translate", () => {
  const segs = [{ idx: 0, en: "Hello." }, { idx: 1, en: "An array." }];
  const good = JSON.stringify([{ idx: 0, idn: "Halo." }, { idx: 1, idn: "Sebuah array." }]);

  it("returns translations from Gemini", async () => {
    const { result, calls } = await withFetch(async () => gemini(good), () => onRequestPost({ request: body(segs), env: makeEnv() }));
    expect((await result.json()).translations).toEqual([{ idx: 0, idn: "Halo." }, { idx: 1, idn: "Sebuah array." }]);
    expect(calls).toHaveLength(1);
  });

  it("retries once when the first answer is broken JSON", async () => {
    let n = 0;
    const { result, calls } = await withFetch(async () => gemini(n++ === 0 ? "not json" : good), () => onRequestPost({ request: body(segs), env: makeEnv() }));
    expect(result.status).toBe(200);
    expect(calls).toHaveLength(2);
  });

  it("returns 502 with a clear message when both attempts are invalid (no silent loss)", async () => {
    const short = JSON.stringify([{ idx: 0, idn: "Halo." }]);
    const { result, calls } = await withFetch(async () => gemini(short), () => onRequestPost({ request: body(segs), env: makeEnv() }));
    expect(result.status).toBe(502);
    expect((await result.json()).error).toBe("Terjemahan gagal. Coba lagi.");
    expect(calls).toHaveLength(2);
  });

  it("rejects without the access code and never calls Gemini", async () => {
    const req = new Request("http://x/api/translate", { method: "POST", body: JSON.stringify({ segments: segs, glossary: [] }) });
    const { result, calls } = await withFetch(async () => gemini(good), () => onRequestPost({ request: req, env: makeEnv() }));
    expect(result.status).toBe(401);
    expect(calls).toHaveLength(0);
  });
});

describe("translateSegments (client)", () => {
  const seg = (idx: number, en: string, unclear = false): Segment => ({ idx, start: idx * 2, end: idx * 2 + 2, en, idn: null, unclear });

  it("skips unclear segments and fills idn for the rest", async () => {
    let sent: any;
    const { result } = await withFetch(
      async (_u, init) => { sent = JSON.parse(init.body); return json({ translations: [{ idx: 0, idn: "Halo." }] }); },
      () => translateSegments([seg(0, "Hello."), seg(1, "", true)], ["array"], "kelas-d"),
    );
    expect(sent.segments).toEqual([{ idx: 0, en: "Hello." }]);
    expect(result[0].idn).toBe("Halo.");
    expect(result[1].idn).toBeNull();
  });
});
