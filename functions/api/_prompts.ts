export function buildTranslatePrompt(items: { idx: number; en: string }[], glossary: string[]): string {
  const lines = items.map((i) => JSON.stringify({ idx: i.idx, en: i.en })).join("\n");
  return [
    "Terjemahkan setiap kalimat bahasa Inggris berikut ke bahasa Indonesia.",
    `Istilah teknis berikut JANGAN diterjemahkan, tulis apa adanya: ${glossary.join(", ")}.`,
    'Kembalikan HANYA JSON array: [{"idx":number,"idn":string}] dengan idx sama persis dengan masukan, satu elemen per kalimat.',
    "Kalimat (satu JSON per baris):",
    lines,
  ].join("\n");
}
