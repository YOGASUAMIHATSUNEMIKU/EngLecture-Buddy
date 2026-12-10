import { useEffect, useRef, useState } from "react";
import { MAX_MISSES, cardMisses, currentCard, isFinished, repeat, startRun, understand } from "../lib/cards";
import { formatMinute } from "../lib/format";
import { dialogProps, useDialog } from "../lib/useDialog";
import { PanelHead } from "./PanelHead";
import type { Card } from "../lib/types";

// cards === null: not made yet. [] : the server found nothing worth asking.
export function CardsPanel(p: { cards: Card[] | null; busy: boolean; error: string | null; onMake: () => void; onJump: (sec: number) => void; onMisses?: (misses: number[]) => void }) {
  const total = p.cards?.length ?? 0;
  // How often each card was sent back with "Ulangi" (it decides the study order), and which cards slipped in this round.
  const [misses, setMisses] = useState(() => cardMisses(p.cards));
  const [slipped, setSlipped] = useState<number[]>([]);
  const [run, setRun] = useState(() => startRun(total, misses));
  const [flipped, setFlipped] = useState(false);
  const approveRef = useRef<HTMLButtonElement>(null);
  const cardRef = useRef<HTMLParagraphElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);
  const moved = useRef(false); // true after the user stepped through the queue: focus then goes to the next card
  // Any new list of cards (new generation, new lecture, opened note) starts a fresh run.
  useEffect(() => {
    const m = cardMisses(p.cards);
    setMisses(m); setSlipped([]); setRun(startRun(p.cards?.length ?? 0, m)); setFlipped(false); moved.current = false;
  }, [p.cards]);
  // Keyboard users keep their place: the buttons they pressed disappear, so focus is moved on purpose.
  useEffect(() => { if (flipped) approveRef.current?.focus(); }, [flipped]);
  useEffect(() => { if (moved.current) { (cardRef.current ?? doneRef.current)?.focus(); moved.current = false; } }, [run]);

  const idx = currentCard(run);
  const card = p.cards && idx !== null ? p.cards[idx] : null;
  const step = (next: (r: typeof run) => typeof run) => { moved.current = true; setRun(next); setFlipped(false); };
  const again = () => {
    if (idx === null) return;
    const m = misses.slice(); while (m.length < total) m.push(0);
    m[idx] = Math.min((m[idx] || 0) + 1, MAX_MISSES);
    setMisses(m); setSlipped((s) => (s.includes(idx) ? s : [...s, idx]));
    p.onMisses?.(m);
    step(repeat);
  };
  const restart = () => { setSlipped([]); step(() => startRun(total, misses)); };

  const [full, setFull] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  useDialog(full, () => setFull(false), panelRef, toggleRef);
  return (
    <section className={`card cards${full ? " panel-full" : ""}`} data-testid="panel-cards" ref={panelRef} {...dialogProps(full, "cards-title")}>
      <PanelHead id="cards-title" name="Kartu Belajar" full={full} toggleRef={toggleRef} onToggle={() => setFull((v) => !v)} />
      <button onClick={p.onMake} disabled={p.busy}>Buat Kartu Belajar</button>
      {p.error && <p role="alert" className="error">{p.error}</p>}
      {p.cards && total === 0 && <p className="hint">Materi terlalu pendek untuk membuat kartu.</p>}
      {p.cards && total > 0 && (
        <div className="study">
          <p className="hint">Paham {run.understood} dari {run.total}</p>
          {run.understood === 0 && slipped.length === 0 && misses.some((m) => m > 0) && <p className="hint">Kartu yang sering diulang muncul lebih dulu.</p>}
          {card ? (
            <>
              <p className="hint">Kartu {run.understood + 1} dari {run.total}</p>
              <div className="flip" aria-live="polite">
                <p key={idx} className="card-front" data-testid="card-front" tabIndex={-1} ref={cardRef}>{card.front}</p>
                {flipped && <p className="card-back" data-testid="card-back">{card.back}</p>}
              </div>
              {flipped ? (
                <div className="study-actions">
                  <button className="chip" onClick={() => p.onJump(card.start)}>menit {formatMinute(card.start)}</button>
                  <button className="primary" ref={approveRef} onClick={() => step(understand)}>Sudah paham</button>
                  <button onClick={again}>Ulangi</button>
                </div>
              ) : (
                <button className="primary" onClick={() => setFlipped(true)}>Tampilkan jawaban</button>
              )}
            </>
          ) : (
            isFinished(run) && (
              <div className="study-done" tabIndex={-1} ref={doneRef}>
                <p><strong>Selesai: {run.understood} kartu paham</strong></p>
                <p className="hint">{total - slipped.length} dari {total} paham di percobaan pertama</p>
                <button onClick={restart}>Mulai lagi</button>
              </div>
            )
          )}
        </div>
      )}
    </section>
  );
}
