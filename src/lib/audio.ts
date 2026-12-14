import { MAX_AUDIO_SECONDS, MAX_FILE_BYTES } from "../config";
import { ApiError } from "./errors";

export type Chunk = { blob: Blob; offset: number; duration: number };

export function planChunks(totalSeconds: number, chunkSeconds: number): { offset: number; duration: number }[] {
  const out: { offset: number; duration: number }[] = [];
  for (let offset = 0; offset < totalSeconds; offset += chunkSeconds) {
    out.push({ offset, duration: Math.min(chunkSeconds, totalSeconds - offset) });
  }
  return out;
}

export function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF");
  v.setUint32(4, 36 + samples.length * 2, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, "data");
  v.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return new Blob([buf], { type: "audio/wav" });
}

export const AUDIO_OPEN_ERROR = "Audio ini tidak bisa dibuka oleh browser. Mungkin berkasnya rusak atau memakai format yang belum didukung. Coba ubah ke .mp3 atau .wav, lalu unggah lagi.";
export const AUDIO_DECODE_ERROR = "Audio ini tidak bisa diproses di perangkat Anda. Kemungkinan rekamannya terlalu panjang atau besar untuk memori perangkat. Coba potong menjadi bagian yang lebih pendek (±10–15 menit) atau ubah ke .mp3, lalu unggah lagi. Bila tetap gagal, buka Panduan lalu tekan \"Salin info masalah\" dan kirim ke ketua kelas.";
export const AUDIO_FORMAT_ERROR = "Format harus .mp3, .wav, .m4a, atau .mp4.";
export const AUDIO_ACCEPT = ".mp3,.wav,.m4a,.mp4";
export const isAcceptedAudio = (name: string) => /\.(mp3|wav|m4a|mp4)$/i.test(name);

export function validateFile(file: File, durationSeconds: number): string | null {
  if (!isAcceptedAudio(file.name)) return AUDIO_FORMAT_ERROR;
  if (file.size > MAX_FILE_BYTES) return "File terlalu besar (maks. 60 MB). Gunakan .mp3.";
  if (!Number.isFinite(durationSeconds)) return "Durasi audio tidak terbaca.";
  if (durationSeconds > MAX_AUDIO_SECONDS) return `Durasi melebihi batas ${MAX_AUDIO_SECONDS / 60} menit.`;
  return null;
}

// --- Browser-only (WebAudio / media element). Not unit-testable in Node; verified in the Task 4 spike. ---

export function getDurationSeconds(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const el = new Audio();
    el.preload = "metadata";
    el.onloadedmetadata = () => { URL.revokeObjectURL(url); resolve(el.duration); };
    el.onerror = () => { URL.revokeObjectURL(url); reject(new ApiError(AUDIO_OPEN_ERROR, 0)); };
    el.src = url;
  });
}

export async function splitToWavChunks(file: File, chunkSeconds: number): Promise<Chunk[]> {
  const unreadable = () => new ApiError(AUDIO_DECODE_ERROR, 0);
  let decoded: AudioBuffer;
  try {
    // 16 kHz saat dekode: buffer hasil ±3x lebih kecil daripada 48 kHz.
    const ctx = new AudioContext({ sampleRate: 16000 });
    decoded = await ctx.decodeAudioData(await file.arrayBuffer());
    await ctx.close();
  } catch {
    throw unreadable();
  }
  const rate = 16000;
  const chunks: Chunk[] = [];
  for (const { offset, duration } of planChunks(decoded.duration, chunkSeconds)) {
    const off = new OfflineAudioContext(1, Math.ceil(duration * rate), rate);
    const src = off.createBufferSource();
    src.buffer = decoded;
    src.connect(off.destination);
    src.start(0, offset, duration);
    const rendered = await off.startRendering();
    chunks.push({ blob: encodeWav(rendered.getChannelData(0), rate), offset, duration });
  }
  return chunks;
}
