export function validateTranslations(input: { idx: number }[], output: unknown): { idx: number; idn: string }[] {
  const fail = () => new Error("Terjemahan tidak lengkap");
  if (!Array.isArray(output)) throw fail();
  const want = new Set(input.map((i) => i.idx));
  const seen = new Set<number>();
  for (const o of output) {
    if (!o || typeof o.idx !== "number" || typeof o.idn !== "string" || !want.has(o.idx) || seen.has(o.idx)) throw fail();
    seen.add(o.idx);
  }
  if (seen.size !== want.size) throw fail();
  return output as { idx: number; idn: string }[];
}

import { NOT_IN_MATERIAL } from "../../src/config";
import type { KeyPoint } from "../../src/lib/types";

const validSecond = (n: unknown, max: number): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= max;

export function guardAnswer(parsed: unknown, maxSeconds: number): { answer: string; sources: number[] } {
  const notFound = { answer: NOT_IN_MATERIAL, sources: [] as number[] };
  const p = parsed as { found?: unknown; answer?: unknown; sources?: unknown } | null;
  if (!p || typeof p !== "object" || p.found !== true || typeof p.answer !== "string" || !Array.isArray(p.sources)) return notFound;
  const sources = p.sources.filter((s): s is number => validSecond(s, maxSeconds));
  return sources.length ? { answer: p.answer, sources } : notFound;
}

export function guardKeyPoints(parsed: unknown, maxSeconds: number): KeyPoint[] {
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((k) => k && typeof k.text === "string" && validSecond(k.start, maxSeconds)).map((k) => ({ text: k.text, start: k.start }));
}
