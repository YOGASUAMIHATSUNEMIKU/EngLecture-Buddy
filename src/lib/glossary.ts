type Store = Pick<Storage, "getItem" | "setItem">;
const KEY = "englecture:glossary";

export const DEFAULT_GLOSSARY: string[] = ["array", "loop", "recursion", "stack", "queue", "JavaScript"];

export function parseTerms(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(/[,\n]/)) {
    const t = raw.trim();
    if (!t || t.length > 50 || seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase());
    out.push(t);
    if (out.length === 50) break;
  }
  return out;
}

export function loadExtraTerms(store: Store | null): string[] {
  try {
    const v = JSON.parse(store?.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function saveExtraTerms(terms: string[], store: Store | null): void {
  try { store?.setItem(KEY, JSON.stringify(terms)); } catch { /* ignore */ }
}

export function allTerms(extra: string[]): string[] {
  const seen = new Set(DEFAULT_GLOSSARY.map((t) => t.toLowerCase()));
  return [...DEFAULT_GLOSSARY, ...extra.filter((t) => !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase()))];
}
