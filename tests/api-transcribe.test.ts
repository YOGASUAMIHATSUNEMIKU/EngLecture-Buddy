import { describe, it, expect } from "vitest";
import { transcribeAudio, ApiError } from "../src/lib/api";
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
