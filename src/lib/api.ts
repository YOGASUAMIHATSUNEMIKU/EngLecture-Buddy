import { CHUNK_SECONDS, TRANSLATE_BATCH } from "../config";
import { splitToWavChunks, type Chunk } from "./audio";
import { cleanSegments } from "./clean";
import { ApiError } from "./errors";
import { DEFAULT_GLOSSARY } from "./glossary";
import type { KeyPoint, RawSegment, Segment } from "./types";

export { ApiError };

const NETWORK_MESSAGE = "Koneksi gagal. Periksa internet lalu coba lagi.";

async function send(path: string, init: RequestInit): Promise<any> {
  let res: Response;
  try {
    res = await fetch(path, { method: "POST", ...init });
  } catch {
    throw new ApiError(NETWORK_MESSAGE, 0);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(body.error ?? "Terjadi kesalahan. Coba lagi.", res.status);
  return body;
}

export const postForm = (path: string, form: FormData, accessCode: string) => send(path, { headers: { "x-access-code": accessCode }, body: form });

export const postJson = (path: string, payload: unknown, accessCode: string) =>
  send(path, { headers: { "x-access-code": accessCode, "content-type": "application/json" }, body: JSON.stringify(payload) });

// Retry transient failures (network, 5xx). Never retry auth (401) or quota (429) or bad requests.
const retryable = (e: unknown) => e instanceof ApiError && (e.status === 0 || e.status >= 500);

const merge = (segs: Segment[], byIdx: Map<number, string>) => segs.map((s) => (byIdx.has(s.idx) ? { ...s, idn: byIdx.get(s.idx)! } : s));

export async function translateSegments(
  segs: Segment[],
  glossary: string[],
  accessCode: string,
  onProgress: (done: number, total: number, current: Segment[]) => void = () => {},
): Promise<Segment[]> {
  const todo = segs.filter((s) => !s.unclear && s.idn === null);
  const byIdx = new Map<number, string>();
  const batches = Math.ceil(todo.length / TRANSLATE_BATCH);
  for (let b = 0; b < batches; b++) {
    const items = todo.slice(b * TRANSLATE_BATCH, (b + 1) * TRANSLATE_BATCH).map((s) => ({ idx: s.idx, en: s.en }));
    const { translations } = (await postJson("/api/translate", { segments: items, glossary }, accessCode)) as { translations: { idx: number; idn: string }[] };
    translations.forEach((t) => byIdx.set(t.idx, t.idn));
    onProgress(b + 1, batches, merge(segs, byIdx));
  }
  return merge(segs, byIdx);
}

export async function transcribeAudio(
  file: File,
  accessCode: string,
  onProgress: (done: number, total: number) => void,
  split: (f: File, chunkSeconds: number) => Promise<Chunk[]> = splitToWavChunks,
  glossary: string[] = DEFAULT_GLOSSARY,
): Promise<Segment[]> {
  const chunks = await split(file, CHUNK_SECONDS);
  const raw: RawSegment[] = [];
  let done = 0;
  for (const c of chunks) {
    const form = new FormData();
    form.set("file", c.blob, "chunk.wav");
    form.set("offset", String(c.offset));
    form.set("durationSeconds", String(c.duration));
    let body: any;
    for (let attempt = 0; ; attempt++) {
      try {
        body = await postForm("/api/transcribe", form, accessCode);
        break;
      } catch (e) {
        if (attempt >= 2 || !retryable(e)) throw e;
      }
    }
    raw.push(...(body.segments as RawSegment[]));
    onProgress(++done, chunks.length);
  }
  return cleanSegments(raw, glossary);
}

const forServer = (segs: Segment[]) => segs.filter((s) => !s.unclear).map((s) => ({ start: s.start, en: s.en }));

export async function askChat(question: string, segs: Segment[], accessCode: string): Promise<{ answer: string; sources: number[] }> {
  return postJson("/api/chat", { question, segments: forServer(segs) }, accessCode);
}

export async function makeKeyPoints(segs: Segment[], accessCode: string): Promise<KeyPoint[]> {
  const { points } = await postJson("/api/keypoints", { segments: forServer(segs) }, accessCode);
  return points as KeyPoint[];
}
