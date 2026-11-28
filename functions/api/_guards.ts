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
