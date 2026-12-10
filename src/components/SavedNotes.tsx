import { useRef } from "react";
import type { Note } from "../lib/types";

export type BackupMessage = { text: string; error: boolean };

export function SavedNotes(p: {
  notes: Note[]; onOpen: (n: Note) => void; onExport: (n: Note) => void; onDelete: (id: string) => void;
  onBackup: () => void; onRestore: (f: File) => void; message: BackupMessage | null;
}) {
  const pick = useRef<HTMLInputElement>(null);
  return (
    <section className="card" data-tour="saved" data-testid="panel-saved">
      <h2>Catatan Anda</h2>
      {p.notes.length === 0 ? (
        <p className="hint">Belum ada catatan.</p>
      ) : (
        <ul className="saved">
          {p.notes.map((n) => (
            <li key={n.id}>
              <strong>{n.title}</strong> <span className="hint">{new Date(n.createdAt).toLocaleDateString("id-ID")}</span>
              <div>
                <button aria-label={`Buka ${n.title}`} onClick={() => p.onOpen(n)}>Buka</button>{" "}
                <button aria-label={`Ekspor ${n.title}`} onClick={() => p.onExport(n)}>Ekspor</button>{" "}
                <button aria-label={`Hapus ${n.title}`} onClick={() => p.onDelete(n.id)}>Hapus</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="backup">
        <button disabled={p.notes.length === 0} onClick={p.onBackup}>Cadangkan semua</button>
        <button onClick={() => pick.current?.click()}>Pulihkan dari file</button>
        <input ref={pick} type="file" accept=".json,application/json" hidden aria-label="Pulihkan dari file cadangan"
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) p.onRestore(f); }} />
      </div>
      {p.message && <p role={p.message.error ? "alert" : "status"} className={p.message.error ? "error" : "hint"}>{p.message.text}</p>}
    </section>
  );
}
