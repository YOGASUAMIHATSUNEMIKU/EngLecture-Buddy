import { describe, it, expect } from "vitest";
import { transcribeAudio, ApiError, type TranscribeState } from "../src/lib/api";
import { withFetch, json } from "./_helpers";

const chunks = [
  { blob: new Blob(["a"]), offset: 0, duration: 300 },
  { blob: new Blob(["b"]), offset: 300, duration: 50 },
];
const split = async () => chunks;

describe("transcribeAudio", () => {
  it("sends chunks in order, reports progress, merges and cleans", async () => {
    let n = 0;
    const progress: [number, number][] = [];
    const { result, calls } = await withFetch(
      async () => json({ segments: [{ start: n++ * 300 + 1, end: n * 300, text: n === 1 ? "Um, hello class." : "Next topic." }] }),
      () => transcribeAudio(new File(["x"], "k.mp3"), "kelas-d", (d, t) => progress.push([d, t]), split),
    );
    expect(calls).toHaveLength(2);
    expect(calls[0].init.headers["x-access-code"]).toBe("kelas-d");
    expect(progress).toEqual([[1, 2], [2, 2]]);
    expect(result.map((s) => s.en)).toEqual(["Hello class.", "Next topic."]);
  });

  it("throws ApiError carrying the server's Indonesian message and status", async () => {
    const run = withFetch(async () => json({ error: "Kode akses salah." }, 401), () => transcribeAudio(new File(["x"], "k.mp3"), "salah", () => {}, split));
    await run.then(
      () => { throw new Error("should have thrown"); },
      (e) => { expect(e instanceof ApiError).toBe(true); expect(e.status).toBe(401); expect(e.message).toBe("Kode akses salah."); },
    );
  });
});

describe("transcribeAudio resilience (review: Important 3)", () => {
  const ok = () => json({ segments: [{ start: 1, end: 2, text: "Hello." }] });

  it("retries a failing chunk and succeeds", async () => {
    let n = 0;
    const { result, calls } = await withFetch(async () => (n++ === 0 ? json({ error: "Transkripsi gagal. Coba lagi." }, 502) : ok()), () => transcribeAudio(new File(["x"], "k.mp3"), "kelas-d", () => {}, async () => [chunks[0]]));
    expect(result).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });
  it("does not retry 401 or 429", async () => {
    for (const status of [401, 429]) {
      const run = withFetch(async () => json({ error: "x" }, status), () => transcribeAudio(new File(["x"], "k.mp3"), "c", () => {}, async () => [chunks[0]]));
      await run.then(() => { throw new Error("should throw"); }, (e) => expect(e.status).toBe(status));
    }
  });
  it("turns a network failure into an Indonesian ApiError instead of raw 'Failed to fetch'", async () => {
    const run = withFetch(async () => { throw new TypeError("Failed to fetch"); }, () => transcribeAudio(new File(["x"], "k.mp3"), "c", () => {}, async () => [chunks[0]]));
    await run.then(() => { throw new Error("should throw"); }, (e) => { expect(e instanceof ApiError).toBe(true); expect(e.message).toBe("Koneksi gagal. Periksa internet lalu coba lagi."); });
  });
});

describe("transcribeAudio resume", () => {
  const three = [
    { blob: new Blob(["a"]), offset: 0, duration: 300 },
    { blob: new Blob(["b"]), offset: 300, duration: 300 },
    { blob: new Blob(["c"]), offset: 600, duration: 50 },
  ];
  const split3 = async () => three;
  const seg = (n: number) => json({ segments: [{ start: n * 300 + 1, end: n * 300 + 2, text: `Part ${n}.` }] });
  const file = () => new File(["x"], "k.mp3");

  it("keeps the finished chunks when a later one fails, then continues from there without redoing them", async () => {
    const state: TranscribeState = { raw: [], done: 0, total: 0 };
    let n = 0;
    await withFetch(async () => (n++ === 1 ? json({ error: "Format ditolak" }, 400) : seg(n - 1)), () => transcribeAudio(file(), "c", () => {}, split3, [], state)).then(
      () => { throw new Error("should have failed"); },
      (e) => expect(e instanceof ApiError).toBe(true),
    );
    expect(state.done).toBe(1);
    expect(state.total).toBe(3);
    expect(state.raw).toHaveLength(1);

    const progress: [number, number][] = [];
    let m = 1;
    const { result, calls } = await withFetch(async () => seg(m++), () => transcribeAudio(file(), "c", (d, t) => progress.push([d, t]), split3, [], state));
    expect(calls).toHaveLength(2);
    expect(progress).toEqual([[2, 3], [3, 3]]);
    expect(result.map((s) => s.en)).toEqual(["Part 0.", "Part 1.", "Part 2."]);
    expect(state.done).toBe(3);
  });
  it("a fresh state behaves as before (all chunks sent)", async () => {
    let m = 0;
    const { calls } = await withFetch(async () => seg(m++), () => transcribeAudio(file(), "c", () => {}, split3, []));
    expect(calls).toHaveLength(3);
  });
});
