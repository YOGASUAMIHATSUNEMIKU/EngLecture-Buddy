import { formatMinute } from "../lib/format";
import type { KeyPoint } from "../lib/types";

export function KeyPoints(p: { points: KeyPoint[]; busy: boolean; error: string | null; onMake: () => void; onJump: (sec: number) => void }) {
  return (
    <section className="card">
      <h2>Poin Kunci</h2>
      <button onClick={p.onMake} disabled={p.busy}>Buat Poin Kunci</button>
      {p.error && <p role="alert" className="error">{p.error}</p>}
      <ul>
        {p.points.map((k, i) => (
          <li key={i}>{k.text} <button className="chip" onClick={() => p.onJump(k.start)}>menit {formatMinute(k.start)}</button></li>
        ))}
      </ul>
    </section>
  );
}
