import { CHUNK_SECONDS, TRANSLATE_BATCH } from "../config";
import { splitToWavChunks, type Chunk } from "./audio";
import { cleanSegments } from "./clean";
import { ApiError } from "./errors";
import { DEFAULT_GLOSSARY } from "./glossary";
import type { Card, KeyPoint, Quota, RawSegment, Section, Segment } from "./types";

export { ApiError };

const NETWORK_MESSAGE = "Koneksi gagal. Periksa internet lalu coba lagi.";

const API_ORIGIN = typeof window !== "undefined" && window.location.hostname.endsWith("github.io")
  ? "https://englecture-buddy.pages.dev"
  : "";

const apiUrl = (path: string) => `${API_ORIGIN}${path}`;

async function send(path: string, init: RequestInit): Promise<any> {
  let res: Response;
  try {
    res = await fetch(apiUrl(path), { method: "POST", ...init });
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

// Progress that survives a failure: pass the same object to a second call and only the missing chunks are sent.
export type TranscribeState = { raw: RawSegment[]; done: number; total: number };

export async function transcribeAudio(
  file: File,
  accessCode: string,
  onProgress: (done: number, total: number) => void,
  split: (f: File, chunkSeconds: number) => Promise<Chunk[]> = splitToWavChunks,
  glossary: string[] = DEFAULT_GLOSSARY,
  state: TranscribeState = { raw: [], done: 0, total: 0 },
): Promise<Segment[]> {
  const chunks = await split(file, CHUNK_SECONDS);
  state.total = chunks.length;
  for (let i = state.done; i < chunks.length; i++) {
    const c = chunks[i];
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
    state.raw.push(...(body.segments as RawSegment[]));
    state.done = i + 1;
    onProgress(state.done, chunks.length);
  }
  return cleanSegments(state.raw, glossary);
}

const forServer = (segs: Segment[]) => segs.filter((s) => !s.unclear).map((s) => ({ start: s.start, en: s.en }));

export async function askChat(question: string, segs: Segment[], accessCode: string, history: { question: string; answer: string }[] = []): Promise<{ answer: string; sources: number[] }> {
  return postJson("/api/chat", { question, segments: forServer(segs), history }, accessCode);
}

export async function makeKeyPoints(segs: Segment[], accessCode: string): Promise<KeyPoint[]> {
  const { points } = await postJson("/api/keypoints", { segments: forServer(segs) }, accessCode);
  return points as KeyPoint[];
}

const validSeconds = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0;

export type CodeCheck = { status: "ok" | "wrong" | "unknown"; quota: Quota | null };

// Asks /api/quota, which is behind the access code: 401 = wrong code, 200 = right code (and maybe a quota).
// Anything unclear (network, 5xx) is "unknown" so a real student is never locked out; the server stays the judge.
// Never throws.
export async function checkCode(accessCode: string): Promise<CodeCheck> {
  try {
    const res = await fetch(apiUrl("/api/quota"), { method: "GET", headers: { "x-access-code": accessCode } });
    if (res.status === 401) return { status: "wrong", quota: null };
    if (!res.ok) return { status: "unknown", quota: null };
    let b: any = null;
    try { b = await res.json(); } catch { /* right code, but no readable quota */ }
    if (!b || b.available !== true || !validSeconds(b.capSeconds) || !validSeconds(b.usedSeconds) || !validSeconds(b.remainingSeconds)) return { status: "ok", quota: null };
    return { status: "ok", quota: { capSeconds: b.capSeconds, usedSeconds: b.usedSeconds, remainingSeconds: b.remainingSeconds } };
  } catch {
    return { status: "unknown", quota: null };
  }
}

// Unknown quota (null) hides the indicator and never blocks anything.
export async function getQuota(accessCode: string): Promise<Quota | null> {
  return (await checkCode(accessCode)).quota;
}

export async function makeCards(segs: Segment[], accessCode: string): Promise<Card[]> {
  const { cards } = await postJson("/api/cards", { segments: forServer(segs) }, accessCode);
  return cards as Card[];
}

export async function makeSections(segs: Segment[], accessCode: string): Promise<Section[]> {
  const { sections } = await postJson("/api/sections", { segments: forServer(segs) }, accessCode);
  return sections as Section[];
}
