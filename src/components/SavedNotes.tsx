import type { Note } from "../lib/types";

export function SavedNotes(p: { notes: Note[]; onOpen: (n: Note) => void; onExport: (n: Note) => void; onDelete: (id: string) => void }) {
  return (
    <section className="card" data-testid="panel-saved">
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
    </section>
  );
}
