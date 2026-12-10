import { useRef, useState } from "react";
import { formatMinute } from "../lib/format";
import { dialogProps, useDialog } from "../lib/useDialog";
import { PanelHead } from "./PanelHead";
import type { Section } from "../lib/types";

// sections === null: not made yet. [] : the lecture is too short to split.
export function SectionsPanel(p: { sections: Section[] | null; busy: boolean; error: string | null; onMake: () => void; onJump: (sec: number) => void }) {
  const [full, setFull] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  useDialog(full, () => setFull(false), panelRef, toggleRef);
  return (
    <section className={`card${full ? " panel-full" : ""}`} data-testid="panel-sections" ref={panelRef} {...dialogProps(full, "sections-title")}>
      <PanelHead id="sections-title" name="Ringkasan Per Bagian" full={full} toggleRef={toggleRef} onToggle={() => setFull((v) => !v)} />
      <button onClick={p.onMake} disabled={p.busy}>Buat Ringkasan Per Bagian</button>
      {p.error && <p role="alert" className="error">{p.error}</p>}
      {p.sections && p.sections.length === 0 && <p className="hint">Materi terlalu pendek untuk dibagi menjadi bagian.</p>}
      {p.sections && p.sections.length > 0 && (
        <ol className="sections">
          {p.sections.map((s) => (
            <li key={s.start}>
              <strong className="sec-title">{s.title}</strong>
              <p className="sec-summary">{s.summary}</p>
              <button className="chip" onClick={() => p.onJump(s.start)}>menit {formatMinute(s.start)}</button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
