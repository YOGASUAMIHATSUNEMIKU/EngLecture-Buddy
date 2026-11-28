export type RawSegment = { start: number; end: number; text: string; noSpeechProb?: number; avgLogprob?: number };
export type Segment = { idx: number; start: number; end: number; en: string; idn: string | null; unclear: boolean };
export type KeyPoint = { text: string; start: number };
export type Note = { id: string; title: string; createdAt: string; segments: Segment[]; keyPoints: KeyPoint[] };
