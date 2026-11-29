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

import { NOT_IN_MATERIAL, SNAP_SECONDS } from "../../src/config";
import type { KeyPoint } from "../../src/lib/types";

// A cited minute counts only if a real sentence starts there (within SNAP_SECONDS); it is snapped to that sentence.
function snap(n: unknown, starts: number[]): number | null {
  if (typeof n !== "number" || !Number.isFinite(n) || n < 0) return null;
  let best: number | null = null;
  let bestDist = Infinity;
  for (const s of starts) {
    const d = Math.abs(s - n);
    if (d < bestDist) { bestDist = d; best = s; }
  }
  return bestDist <= SNAP_SECONDS ? best : null;
}

export function guardAnswer(parsed: unknown, starts: number[]): { answer: string; sources: number[] } {
  const notFound = { answer: NOT_IN_MATERIAL, sources: [] as number[] };
  const p = parsed as { found?: unknown; answer?: unknown; sources?: unknown } | null;
  if (!p || typeof p !== "object" || p.found !== true || typeof p.answer !== "string" || !Array.isArray(p.sources)) return notFound;
  const sources = [...new Set(p.sources.map((s) => snap(s, starts)).filter((s): s is number => s !== null))];
  return sources.length ? { answer: p.answer, sources } : notFound;
}

export function guardKeyPoints(parsed: unknown, starts: number[]): KeyPoint[] {
  if (!Array.isArray(parsed)) return [];
  const out: KeyPoint[] = [];
  for (const k of parsed) {
    const start = k && typeof k.text === "string" ? snap(k.start, starts) : null;
    if (start !== null) out.push({ text: k.text, start });
  }
  return out;
}
