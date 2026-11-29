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

describe("POST /api/translate validation (review: Important 4)", () => {
  const raw = (b: unknown) => new Request("http://x/api/translate", { method: "POST", headers: { "x-access-code": "kelas-d" }, body: typeof b === "string" ? b : JSON.stringify(b) });
  const ok = JSON.stringify([{ idx: 0, idn: "Halo." }]);
  const run = (r: Request) => withFetch(async () => gemini(ok), () => onRequestPost({ request: r, env: makeEnv() }));

  it("rejects more than 40 segments per request (client batches)", async () => {
    const segs = Array.from({ length: 41 }, (_, i) => ({ idx: i, en: "x" }));
    const { result, calls } = await run(raw({ segments: segs, glossary: [] }));
    expect(result.status).toBe(400);
    expect(calls).toHaveLength(0);
  });
  it("rejects non-JSON, missing segments, non-array glossary and over-long sentences", async () => {
    for (const b of ["not json", { glossary: [] }, { segments: [{ idx: 0, en: "x" }], glossary: "array" }, { segments: [{ idx: 0, en: "x".repeat(1001) }], glossary: [] }]) {
      const { result, calls } = await run(raw(b));
      expect(result.status).toBe(400);
      expect((await result.json()).error).toBe("Permintaan tidak valid.");
      expect(calls).toHaveLength(0);
    }
  });
});

describe("translateSegments batching (review: Important 3 and 4)", () => {
  const mk = (n: number): Segment[] => Array.from({ length: n }, (_, i) => ({ idx: i, start: i, end: i + 1, en: `s${i}`, idn: null, unclear: false }));
  const echo = async (_u: string, init: any) => { const { segments } = JSON.parse(init.body); return json({ translations: segments.map((s: any) => ({ idx: s.idx, idn: "ID:" + s.en })) }); };

  it("sends 40-sentence batches in order and reports progress", async () => {
    const progress: [number, number][] = [];
    const { result, calls } = await withFetch(echo, () => translateSegments(mk(85), [], "kelas-d", (d, t) => progress.push([d, t])));
    expect(calls).toHaveLength(3);
    expect(JSON.parse(calls[2].init.body).segments).toHaveLength(5);
    expect(progress).toEqual([[1, 3], [2, 3], [3, 3]]);
    expect(result[84].idn).toBe("ID:s84");
  });
  it("only translates segments that still have no translation (retry after a failure)", async () => {
    const segs = mk(3); segs[0].idn = "sudah";
    const { result, calls } = await withFetch(echo, () => translateSegments(segs, [], "kelas-d"));
    expect(JSON.parse(calls[0].init.body).segments.map((s: any) => s.idx)).toEqual([1, 2]);
    expect(result[0].idn).toBe("sudah");
  });
});
