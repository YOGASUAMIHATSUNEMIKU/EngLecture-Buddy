import { LOGPROB_THRESHOLD, NO_SPEECH_THRESHOLD } from "../config";
import type { RawSegment, Segment } from "./types";

const FILLER = /\b(?:um+|uh+|you know|in this case)\b[,.]?\s*/gi;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Only glossary terms with an uppercase letter (e.g. "JavaScript") get spacing/case normalization;
// plain lowercase terms are left alone so sentence-initial capitals are not altered.
function termPatterns(glossary: string[]): { re: RegExp; term: string }[] {
  return glossary
    .filter((t) => t !== t.toLowerCase())
    .map((term) => ({ term, re: new RegExp(`\\b${[...term].map(escape).join("\\s*")}\\b`, "gi") }));
}

const normKey = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();

export function cleanSegments(raw: RawSegment[], glossary: string[]): Segment[] {
  const patterns = termPatterns(glossary);
  const out: Omit<Segment, "idx">[] = [];
  let prevKey: string | null = null;

  for (const r of raw) {
    const unclear =
      (r.noSpeechProb !== undefined && r.noSpeechProb > NO_SPEECH_THRESHOLD) ||
      (r.avgLogprob !== undefined && r.avgLogprob < LOGPROB_THRESHOLD);
    if (unclear) {
      out.push({ start: r.start, end: r.end, en: "", idn: null, unclear: true });
      prevKey = null;
      continue;
    }
    let text = r.text.replace(FILLER, "").replace(/\s+/g, " ").replace(/\s+([,.!?])/g, "$1").replace(/^[,.\s]+/, "").trim();
    for (const { re, term } of patterns) text = text.replace(re, term);
    if (text !== r.text.trim()) text = text.charAt(0).toUpperCase() + text.slice(1);
    if (!normKey(text)) continue;
    const key = normKey(text);
    if (key === prevKey) continue;
    prevKey = key;
    out.push({ start: r.start, end: r.end, en: text, idn: null, unclear: false });
  }
  return out.map((s, idx) => ({ idx, ...s }));
}
