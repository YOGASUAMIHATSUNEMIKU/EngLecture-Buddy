import { useRef, useState } from "react";
import { dialogProps, useDialog } from "../lib/useDialog";
import { PanelHead } from "./PanelHead";
import { UNCLEAR_LABEL } from "../config";
import { formatMinute } from "../lib/format";
import { filterSegments } from "../lib/ui";
import type { Segment } from "../lib/types";

function Highlight({ text, glossary }: { text: string; glossary: string[] }) {
  if (!glossary.length) return <>{text}</>;
  const re = new RegExp(`\\b(${glossary.map((g) => g.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`, "gi");
  return <>{text.split(re).map((part, i) => (i % 2 ? <mark key={i} className="term">{part}</mark> : part))}</>;
}

export function TranscriptView(p: { segments: Segment[]; glossary: string[]; activeIdx: number | null; hasAudio: boolean; onSeek: (sec: number) => void; onEdit: (idx: number, text: string) => void }) {
  const [editing, setEditing] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const shown = filterSegments(p.segments, query);
  const [full, setFull] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  useDialog(full, () => setFull(false), panelRef, toggleRef);
  return (
    <section className={`card${full ? " panel-full" : ""}`} data-testid="panel-transcript" ref={panelRef} {...dialogProps(full, "transcript-title")}>
      <PanelHead id="transcript-title" name="Transkrip Dua Bahasa" full={full} toggleRef={toggleRef} onToggle={() => setFull((v) => !v)} />
      <p className="hint">Periksa terjemahan sebelum melanjutkan</p>
      {p.hasAudio && <p className="hint">Tekan angka menit di kiri (mis. [00:12]) untuk memutar audio dari bagian itu.</p>}
      <input data-autofocus type="search" className="search" placeholder="Cari istilah teknis…" aria-label="Cari di transkrip" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="rows">
        <div className="row head"><span>Menit</span><span>Teks Inggris</span><span>Terjemahan Indonesia</span></div>
        {shown.length === 0 && <p className="hint">Tidak ada yang cocok.</p>}
        {shown.map((s) => (
          <div key={s.idx} className="row" data-seg={s.idx} data-active={p.activeIdx === s.idx ? "true" : "false"}>
            <button className="min" aria-label={`Putar dari menit ${formatMinute(s.start)}`} onClick={() => p.onSeek(s.start)}>[{formatMinute(s.start)}]</button>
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
