import type { RefObject } from "react";

export function PanelHead(p: { id: string; name: string; full: boolean; toggleRef: RefObject<HTMLButtonElement | null>; onToggle: () => void }) {
  return (
    <div className="panel-head">
      <h2 id={p.id}>{p.name}</h2>
      <button ref={p.toggleRef} className="chat-toggle" aria-label={`${p.full ? "Tutup" : "Perbesar"} ${p.name}`} onClick={p.onToggle}>
        {p.full ? "Tutup" : "Perbesar"}
      </button>
    </div>
  );
}
