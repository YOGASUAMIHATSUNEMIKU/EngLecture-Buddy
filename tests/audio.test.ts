import { describe, it, expect } from "vitest";
import { planChunks, encodeWav, validateFile } from "../src/lib/audio";

const file = (name: string) => new File([new Uint8Array(1)], name);

describe("planChunks", () => {
  it("splits with a shorter last chunk", () => {
    expect(planChunks(650, 300)).toEqual([{ offset: 0, duration: 300 }, { offset: 300, duration: 300 }, { offset: 600, duration: 50 }]);
  });
  it("returns one chunk when total equals chunk size", () => {
    expect(planChunks(300, 300)).toEqual([{ offset: 0, duration: 300 }]);
  });
  it("returns no chunks for zero length", () => {
    expect(planChunks(0, 300)).toEqual([]);
  });
});

describe("encodeWav", () => {
  it("writes a 44-byte header plus 16-bit mono PCM", async () => {
    const blob = encodeWav(new Float32Array(16000), 16000);
    expect(blob.size).toBe(44 + 32000);
    const head = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
    expect(String.fromCharCode(...head)).toBe("RIFF");
  });
});

describe("validateFile", () => {
  it("accepts m4a and mp4 in any letter case", () => {
    for (const n of ["rekaman.m4a", "zoom.mp4", "REKAMAN.M4A", "Zoom.Mp4"]) expect(validateFile(file(n), 600)).toBeNull();
  });
  it("accepts mp3 and wav within the limit", () => {
    expect(validateFile(file("kuliah.mp3"), 600)).toBeNull();
    expect(validateFile(file("kuliah.WAV"), 600)).toBeNull();
  });
  it("rejects other formats", () => {
    expect(validateFile(file("kuliah.ogg"), 600)).toBe("Format harus .mp3, .wav, .m4a, atau .mp4.");
    expect(validateFile(file("kuliah.mp3.exe"), 600)).toBe("Format harus .mp3, .wav, .m4a, atau .mp4.");
  });
  it("rejects audio longer than the configured limit (30 minutes until the spike is run)", () => {
    expect(validateFile(file("kuliah.mp3"), 1800)).toBeNull();
    expect(validateFile(file("kuliah.mp3"), 1801)).toBe("Durasi melebihi batas 30 menit.");
  });
  it("rejects unreadable durations (NaN, Infinity)", () => {
    expect(validateFile(file("kuliah.mp3"), NaN)).toBe("Durasi audio tidak terbaca.");
    expect(validateFile(file("kuliah.mp3"), Infinity)).toBe("Durasi audio tidak terbaca.");
  });
  it("rejects files above 60 MB before decoding (phone memory guard)", () => {
    const big = file("kuliah.wav");
    Object.defineProperty(big, "size", { value: 61 * 1024 * 1024 });
    expect(validateFile(big, 600)).toBe("File terlalu besar (maks. 60 MB). Gunakan .mp3.");
  });
});

import { Resampler, wavFromInt16, recordFileName } from "../src/lib/recorder";

describe("Resampler", () => {
  it("48 kHz in gives about one third as many 16 kHz samples, with the level kept", () => {
    const rs = new Resampler(48000);
    const out = rs.push(new Float32Array(4800).fill(0.5));
    expect(Math.abs(out.length - 1600) <= 1).toBe(true);
    expect(out[10]).toBe(Math.round(0.5 * 0x7fff));
  });
  it("gives the same total when the audio arrives in odd-sized blocks", () => {
    const a = new Resampler(44100), b = new Resampler(44100);
    const all = Float32Array.from({ length: 44100 }, (_, i) => Math.sin(i / 20));
    const whole = a.push(all).length;
    let parts = 0;
    for (let i = 0; i < all.length; i += 1000) parts += b.push(all.subarray(i, i + 1000)).length;
    expect(Math.abs(whole - parts) <= 1).toBe(true);
    expect(Math.abs(whole - 16000) <= 2).toBe(true);
  });
});

describe("wavFromInt16", () => {
  it("writes a valid 16 kHz mono header whose data length matches the blocks", async () => {
    const blob = wavFromInt16([new Int16Array(8000), new Int16Array(8000)]);
    expect(blob.size).toBe(44 + 32000);
    const v = new DataView(await blob.slice(0, 44).arrayBuffer());
    expect(v.getUint32(24, true)).toBe(16000);
    expect(v.getUint32(40, true)).toBe(32000);
    expect(v.getUint16(22, true)).toBe(1);
  });
  it("names recordings with the local date and time and a .wav ending the upload check accepts", () => {
    expect(recordFileName(new Date(2026, 11, 9, 8, 5))).toBe("rekaman-20261209-0805.wav");
  });
});
