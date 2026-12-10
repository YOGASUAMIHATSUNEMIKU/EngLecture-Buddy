export type RawSegment = { start: number; end: number; text: string; noSpeechProb?: number; avgLogprob?: number };
export type Segment = { idx: number; start: number; end: number; en: string; idn: string | null; unclear: boolean };
export type KeyPoint = { text: string; start: number };
export type Section = { title: string; summary: string; start: number };
export type Card = { front: string; back: string; start: number; misses?: number }; // misses: how often the student pressed "Ulangi" (1..99); absent = never
export type Note = { id: string; title: string; createdAt: string; segments: Segment[]; keyPoints: KeyPoint[]; cards?: Card[] };
export type Quota = { capSeconds: number; usedSeconds: number; remainingSeconds: number };
