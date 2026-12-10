// Turns a model answer into simple blocks the UI can draw as real paragraphs and lists. Never produces HTML.
export type Block = { kind: "p"; text: string } | { kind: "ol" | "ul"; items: string[] };
export type Inline = { bold: boolean; text: string };

const OL = /^\s*\d+[.)]\s+(.*)$/;
const UL = /^\s*[-*•]\s+(.*)$/;

export function parseAnswer(text: string): Block[] {
  const blocks: Block[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const ol = OL.exec(line), ul = ol ? null : UL.exec(line);
    const kind = ol ? "ol" : ul ? "ul" : "p";
    if (kind === "p") { blocks.push({ kind, text: line }); continue; }
    const item = (ol ?? ul)![1].trim();
    const last = blocks[blocks.length - 1];
    if (last && last.kind === kind) last.items.push(item);
    else blocks.push({ kind, items: [item] });
  }
  return blocks;
}

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let rest = text;
  for (;;) {
    const m = /\*\*([^*\n]+)\*\*/.exec(rest);
    if (!m) break;
    if (m.index > 0) out.push({ bold: false, text: rest.slice(0, m.index) });
    out.push({ bold: true, text: m[1] });
    rest = rest.slice(m.index + m[0].length);
  }
  if (rest) out.push({ bold: false, text: rest });
  return out;
}
