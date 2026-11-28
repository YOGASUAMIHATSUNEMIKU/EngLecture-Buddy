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
