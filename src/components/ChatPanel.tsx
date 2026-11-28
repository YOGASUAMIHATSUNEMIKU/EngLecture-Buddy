import { useState } from "react";
import { formatMinute } from "../lib/format";

export type ChatMessage = { question: string; answer: string; sources: number[] };

export function ChatPanel(p: { messages: ChatMessage[]; busy: boolean; error: string | null; onAsk: (q: string) => void; onJump: (sec: number) => void }) {
  const [q, setQ] = useState("");
  return (
    <section className="card" data-testid="panel-chat">
      <h2>Tanya Materi</h2>
      <div className="chat">
        {p.messages.map((m, i) => (
          <div key={i}>
            <p className="bubble user">{m.question}</p>
            <p className="bubble bot">{m.answer}</p>
            <p>
              {m.sources.map((s) => (
                <button key={s} className="chip" onClick={() => p.onJump(s)}>Sumber: menit {formatMinute(s)}</button>
              ))}
            </p>
          </div>
        ))}
      </div>
      {p.error && <p role="alert" className="error">{p.error}</p>}
      <form onSubmit={(e) => { e.preventDefault(); if (q.trim()) { p.onAsk(q.trim()); setQ(""); } }}>
        <input placeholder="Tulis pertanyaan..." value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="primary" type="submit" disabled={p.busy}>Kirim</button>
      </form>
    </section>
  );
}
