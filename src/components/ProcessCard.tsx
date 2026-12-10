import { processStages, type Phase } from "../lib/ui";

const ICON = { done: "✓", active: "●", queued: "○" } as const;

export function ProcessCard(p: { phase: Phase; progress: { done: number; total: number } | null; status: string | null }) {
  const pct = p.progress && p.progress.total ? Math.round((p.progress.done / p.progress.total) * 100) : null;
  return (
    <section className="card process" data-testid="process-card">
      <h2>Memproses audio…</h2>
      <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct ?? undefined}>
        <span style={{ width: `${pct ?? 8}%` }} />
      </div>
      <ul className="stages">
        {processStages(p.phase).map((s) => (
          <li key={s.label} data-stage-state={s.state}><span aria-hidden="true">{ICON[s.state]}</span> <span>{s.label}</span></li>
        ))}
      </ul>
      {p.status && <p role="status" className="hint">{p.status}</p>}
    </section>
  );
}
