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
import type { Card, KeyPoint, Section } from "../../src/lib/types";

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

const MAX_FRONT = 120;
const MAX_BACK = 300;
const MAX_CARDS = 10;

// A card survives only with a non-empty front and back within the limits and a minute that matches a real sentence.
export function guardCards(parsed: unknown, starts: number[]): Card[] {
  if (!Array.isArray(parsed)) return [];
  const out: Card[] = [];
  const seen = new Set<string>();
  for (const c of parsed) {
    if (!c || typeof c.front !== "string" || typeof c.back !== "string") continue;
    const front = c.front.trim();
    const back = c.back.trim();
    const start = snap(c.start, starts);
    if (!front || !back || front.length > MAX_FRONT || back.length > MAX_BACK || start === null) continue;
    const key = front.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ front, back, start });
    if (out.length === MAX_CARDS) break;
  }
  return out;
}

const MAX_TITLE = 80;
const MAX_SUMMARY = 200;
const MAX_SECTIONS = 8;

// Gemini sometimes writes a little past the limits it was given. A section is kept with its text shortened to the
// limit (at a word boundary, marked with an ellipsis) instead of being thrown away: dropping it would leave holes in
// the lecture, or an empty result for a long one.
function shorten(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return (space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd() + "…";
}

// A section survives only with a non-empty title and summary and a minute that matches a real sentence start.
// Result: one section per start, in lecture order, at most MAX_SECTIONS.
export function guardSections(parsed: unknown, starts: number[]): Section[] {
  if (!Array.isArray(parsed)) return [];
  const byStart = new Map<number, Section>();
  for (const c of parsed) {
    if (!c || typeof c.title !== "string" || typeof c.summary !== "string") continue;
    const title = shorten(c.title.trim(), MAX_TITLE);
    const summary = shorten(c.summary.trim(), MAX_SUMMARY);
    const start = snap(c.start, starts);
    if (!title || !summary || start === null) continue;
    if (!byStart.has(start)) byStart.set(start, { title, summary, start });
  }
  return [...byStart.values()].sort((a, b) => a.start - b.start).slice(0, MAX_SECTIONS);
}
