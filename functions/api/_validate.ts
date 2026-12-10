import { MAX_HISTORY_ANSWER_CHARS, MAX_HISTORY_TURNS, MAX_QUESTION_CHARS, MAX_SEGMENTS, MAX_SENTENCE_CHARS, TRANSLATE_BATCH } from "../../src/config";

const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;

export function parseTimedSegments(v: unknown): { start: number; en: string }[] | null {
  if (!Array.isArray(v) || v.length < 1 || v.length > MAX_SEGMENTS) return null;
  const out: { start: number; en: string }[] = [];
  for (const s of v) {
    if (!obj(s) || typeof s.start !== "number" || !Number.isFinite(s.start) || s.start < 0 || !text(s.en, MAX_SENTENCE_CHARS)) return null;
    out.push({ start: s.start, en: s.en });
  }
  return out;
}

// Earlier exchanges help a follow-up like "benarkah?" make sense. Anything malformed is ignored, never an error.
function parseHistory(v: unknown): { question: string; answer: string }[] {
  if (!Array.isArray(v)) return [];
  const ok: { question: string; answer: string }[] = [];
  for (const h of v) {
    if (!obj(h) || typeof h.question !== "string" || typeof h.answer !== "string") continue;
    const question = h.question.trim().slice(0, MAX_QUESTION_CHARS), answer = h.answer.trim().slice(0, MAX_HISTORY_ANSWER_CHARS);
    if (question && answer) ok.push({ question, answer });
  }
  return ok.slice(-MAX_HISTORY_TURNS);
}

export function parseChatBody(v: unknown): { question: string; segments: { start: number; en: string }[]; history: { question: string; answer: string }[] } | null {
  if (!obj(v) || typeof v.question !== "string") return null;
  const question = v.question.trim();
  const segments = parseTimedSegments(v.segments);
  if (!question || question.length > MAX_QUESTION_CHARS || !segments) return null;
  return { question, segments, history: parseHistory(v.history) };
}

export function parseTranslateBody(v: unknown): { segments: { idx: number; en: string }[]; glossary: string[] } | null {
  if (!obj(v) || !Array.isArray(v.segments) || !Array.isArray(v.glossary)) return null;
  if (v.segments.length < 1 || v.segments.length > TRANSLATE_BATCH || v.glossary.length > 200) return null;
  if (!v.glossary.every((g) => text(g, 50))) return null;
  const segments: { idx: number; en: string }[] = [];
  for (const s of v.segments) {
    if (!obj(s) || typeof s.idx !== "number" || !Number.isInteger(s.idx) || !text(s.en, MAX_SENTENCE_CHARS)) return null;
    segments.push({ idx: s.idx, en: s.en });
  }
  return { segments, glossary: v.glossary as string[] };
}
