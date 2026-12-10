import { useEffect, useRef, useState } from "react";
import { formatMinute } from "../lib/format";
import { SUGGESTED_QUESTIONS } from "../config";

import { parseAnswer, parseInline } from "../lib/answer";
import { dialogProps, useDialog } from "../lib/useDialog";
import { PanelHead } from "./PanelHead";

function Inline({ text }: { text: string }) {
  return <>{parseInline(text).map((t, i) => (t.bold ? <strong key={i}>{t.text}</strong> : <span key={i}>{t.text}</span>))}</>;
}

function Answer({ text }: { text: string }) {
  return (
    <div className="answer">
      {parseAnswer(text).map((b, i) =>
        b.kind === "p" ? <p key={i}><Inline text={b.text} /></p>
          : b.kind === "ol" ? <ol key={i}>{b.items.map((it, j) => <li key={j}><Inline text={it} /></li>)}</ol>
            : <ul key={i}>{b.items.map((it, j) => <li key={j}><Inline text={it} /></li>)}</ul>)}
    </div>
  );
}

export type ChatMessage = { question: string; answer: string; sources: number[] };

async function copyText(text: string) {
  try { await navigator.clipboard?.writeText(text); } catch { /* clipboard unavailable: nothing to do */ }
}

export function ChatPanel(p: { messages: ChatMessage[]; busy: boolean; error: string | null; onAsk: (q: string) => void; onJump: (sec: number) => void }) {
  const [q, setQ] = useState("");
  const [full, setFull] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { const c = logRef.current; if (c) c.scrollTop = c.scrollHeight; }, [p.messages.length, full]);
  useDialog(full, () => setFull(false), panelRef, toggleRef);
  return (
    <section className={`card${full ? " panel-full" : ""}`} data-testid="panel-chat" ref={panelRef} {...dialogProps(full, "chat-title")}>
      <PanelHead id="chat-title" name="Tanya Materi" full={full} toggleRef={toggleRef} onToggle={() => setFull((v) => !v)} />
      <div className="chat" ref={logRef} role="log" aria-live="polite">
        {p.messages.map((m, i) => (
          <div key={i}>
            <div className="bubble user"><span className="who">Anda</span><p>{m.question}</p></div>
            <div className="bubble bot">
              <span className="who">AI Tutor</span>
              <Answer text={m.answer} />
              <button className="copy" aria-label="Salin" onClick={() => copyText(m.answer)}>Salin</button>
            </div>
            <p>
              {m.sources.map((s) => (
                <button key={s} className="chip" onClick={() => p.onJump(s)}>Sumber: menit {formatMinute(s)}</button>
              ))}
            </p>
          </div>
        ))}
        {p.messages.length === 0 && (
          <div className="suggest" role="group" aria-label="Saran untuk bertanya">
            {SUGGESTED_QUESTIONS.map((s) => (
              <button key={s} type="button" className="chip suggest-chip" disabled={p.busy} onClick={() => p.onAsk(s)}>{s}</button>
            ))}
          </div>
        )}
        {p.busy && <div className="typing" aria-hidden="true"><span /><span /><span /></div>}
      </div>
      {p.error && <p role="alert" className="error">{p.error}</p>}
      <form onSubmit={(e) => { e.preventDefault(); if (q.trim()) { p.onAsk(q.trim()); setQ(""); } }}>
        <input data-autofocus aria-label="Pertanyaan" placeholder="Tulis pertanyaan..." value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="primary" type="submit" disabled={p.busy}>Kirim</button>
      </form>
    </section>
  );
}
