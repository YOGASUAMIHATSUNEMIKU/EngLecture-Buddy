import { useState } from "react";
import { UNCLEAR_LABEL } from "../config";
import { formatMinute } from "../lib/format";
import type { Segment } from "../lib/types";

function Highlight({ text, glossary }: { text: string; glossary: string[] }) {
  if (!glossary.length) return <>{text}</>;
  const re = new RegExp(`\\b(${glossary.map((g) => g.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`, "gi");
  return <>{text.split(re).map((part, i) => (i % 2 ? <mark key={i} className="term">{part}</mark> : part))}</>;
}

export function TranscriptView(p: { segments: Segment[]; glossary: string[]; activeIdx: number | null; onEdit: (idx: number, text: string) => void }) {
  const [editing, setEditing] = useState<number | null>(null);
  return (
    <section className="card" data-testid="panel-transcript">
      <h2>Transkrip Dua Bahasa</h2>
      <p className="hint">Periksa terjemahan sebelum melanjutkan</p>
      <div className="rows">
        <div className="row head"><span>Menit</span><span>Teks Inggris</span><span>Terjemahan Indonesia</span></div>
        {p.segments.map((s) => (
          <div key={s.idx} className="row" data-seg={s.idx} data-active={p.activeIdx === s.idx ? "true" : "false"}>
            <span className="min">{formatMinute(s.start)}</span>
            <span lang="en">{s.unclear ? UNCLEAR_LABEL : <Highlight text={s.en} glossary={p.glossary} />}</span>
            <span>
              {s.unclear ? UNCLEAR_LABEL : editing === s.idx ? (
                <>
                  <textarea aria-label={`Terjemahan ${s.idx}`} value={s.idn ?? ""} onChange={(e) => p.onEdit(s.idx, e.target.value)} />
                  <button aria-label={`Selesai edit ${s.idx}`} onClick={() => setEditing(null)}>Selesai</button>
                </>
              ) : (
                <>
                  {s.idn === null ? <em className="hint">belum diterjemahkan</em> : <Highlight text={s.idn} glossary={p.glossary} />}{" "}
                  <button aria-label={`Edit terjemahan ${s.idx}`} onClick={() => setEditing(s.idx)}>✎</button>
                </>
              )}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
