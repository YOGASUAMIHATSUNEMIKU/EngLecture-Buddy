import type { Card } from "./types";

// Study queue over card indexes. "Ulangi" sends the current card to the back; "Sudah paham" removes it.
export type CardRun = { queue: number[]; understood: number; total: number };

export const MAX_MISSES = 99;
const missCount = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) && v >= 1 ? Math.min(Math.floor(v), MAX_MISSES) : 0);

// Light spaced repetition: the cards the student missed most come first; ties keep lecture order.
export const startRun = (total: number, misses: unknown[] = []): CardRun => {
  const order = Array.from({ length: total }, (_, i) => i);
  const m = (i: number) => missCount(misses[i]);
  order.sort((a, b) => m(b) - m(a) || a - b);
  return { queue: order, understood: 0, total };
};
export const currentCard = (run: CardRun): number | null => run.queue[0] ?? null;
export const isFinished = (run: CardRun): boolean => run.queue.length === 0;
export const understand = (run: CardRun): CardRun =>
  run.queue.length ? { ...run, queue: run.queue.slice(1), understood: run.understood + 1 } : run;
export const repeat = (run: CardRun): CardRun =>
  run.queue.length ? { ...run, queue: [...run.queue.slice(1), run.queue[0]] } : run;

// Saved notes come from localStorage and may be old or damaged: keep only well-formed cards, or null if none.
export function sanitizeCards(value: unknown): Card[] | null {
  if (!Array.isArray(value)) return null;
  const ok = value.filter((c): c is Card =>
    !!c && typeof c.front === "string" && c.front.trim() !== "" && typeof c.back === "string" && c.back.trim() !== "" &&
    typeof c.start === "number" && Number.isFinite(c.start) && c.start >= 0);
  // rebuilt: unknown fields never survive; misses is kept only as a positive whole number (99 at most)
  return ok.length ? ok.map((c) => { const misses = missCount((c as Card).misses); return { front: c.front, back: c.back, start: c.start, ...(misses ? { misses } : {}) }; }) : null;
}

/** Miss counts lined up with the cards (0 when a card has none). */
export const cardMisses = (cards: Card[] | null | undefined): number[] => (cards ?? []).map((c) => missCount(c.misses));

/** A copy of the cards with the counts written back; a zero count leaves no field behind. */
export const withMisses = (cards: Card[], misses: number[]): Card[] =>
  cards.map((c, i) => { const { misses: _old, ...rest } = c; const m = missCount(misses[i]); return m ? { ...rest, misses: m } : rest; });
