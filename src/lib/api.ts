import { CHUNK_SECONDS } from "../config";
import { splitToWavChunks, type Chunk } from "./audio";
import { cleanSegments } from "./clean";
import { DEFAULT_GLOSSARY } from "./glossary";
import type { KeyPoint, RawSegment, Segment } from "./types";

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function postForm(path: string, form: FormData, accessCode: string): Promise<any> {
  const res = await fetch(path, { method: "POST", headers: { "x-access-code": accessCode }, body: form });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(body.error ?? "Terjadi kesalahan. Coba lagi.", res.status);
  return body;
}

export async function postJson(path: string, payload: unknown, accessCode: string): Promise<any> {
  const res = await fetch(path, { method: "POST", headers: { "x-access-code": accessCode, "content-type": "application/json" }, body: JSON.stringify(payload) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(body.error ?? "Terjadi kesalahan. Coba lagi.", res.status);
  return body;
}

export async function translateSegments(segs: Segment[], glossary: string[], accessCode: string): Promise<Segment[]> {
  const toSend = segs.filter((s) => !s.unclear).map((s) => ({ idx: s.idx, en: s.en }));
  if (toSend.length === 0) return segs;
  const { translations } = (await postJson("/api/translate", { segments: toSend, glossary }, accessCode)) as { translations: { idx: number; idn: string }[] };
  const byIdx = new Map(translations.map((t) => [t.idx, t.idn]));
  return segs.map((s) => (s.unclear ? s : { ...s, idn: byIdx.get(s.idx) ?? null }));
}

export async function transcribeAudio(
  file: File,
  accessCode: string,
  onProgress: (done: number, total: number) => void,
  split: (f: File, chunkSeconds: number) => Promise<Chunk[]> = splitToWavChunks,
): Promise<Segment[]> {
  const chunks = await split(file, CHUNK_SECONDS);
  const raw: RawSegment[] = [];
  let done = 0;
  for (const c of chunks) {
    const form = new FormData();
    form.set("file", c.blob, "chunk.wav");
    form.set("offset", String(c.offset));
    form.set("durationSeconds", String(c.duration));
    const body = await postForm("/api/transcribe", form, accessCode);
    raw.push(...(body.segments as RawSegment[]));
    onProgress(++done, chunks.length);
  }
  return cleanSegments(raw, DEFAULT_GLOSSARY);
}

const forServer = (segs: Segment[]) => segs.filter((s) => !s.unclear).map((s) => ({ start: s.start, en: s.en }));

export async function askChat(question: string, segs: Segment[], accessCode: string): Promise<{ answer: string; sources: number[] }> {
  return postJson("/api/chat", { question, segments: forServer(segs) }, accessCode);
}

export async function makeKeyPoints(segs: Segment[], accessCode: string): Promise<KeyPoint[]> {
  const { points } = await postJson("/api/keypoints", { segments: forServer(segs) }, accessCode);
  return points as KeyPoint[];
}
