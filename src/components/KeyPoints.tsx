import { useRef, useState } from "react";
import { formatMinute } from "../lib/format";
import { dialogProps, useDialog } from "../lib/useDialog";
import { PanelHead } from "./PanelHead";
import type { KeyPoint } from "../lib/types";

export function KeyPoints(p: { points: KeyPoint[]; busy: boolean; error: string | null; onMake: () => void; onJump: (sec: number) => void }) {
  const [full, setFull] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  useDialog(full, () => setFull(false), panelRef, toggleRef);
  return (
    <section className={`card${full ? " panel-full" : ""}`} data-testid="panel-keypoints" ref={panelRef} {...dialogProps(full, "kp-title")}>
      <PanelHead id="kp-title" name="Poin Kunci" full={full} toggleRef={toggleRef} onToggle={() => setFull((v) => !v)} />
      <button onClick={p.onMake} disabled={p.busy}>Buat Poin Kunci</button>
      {p.error && <p role="alert" className="error">{p.error}</p>}
      <ol className="points">
        {p.points.map((k, i) => (
          <li key={i}>{k.text} <button className="chip" onClick={() => p.onJump(k.start)}>menit {formatMinute(k.start)}</button></li>
        ))}
      </ol>
    </section>
  );
}
