import { useEffect, useRef, useState } from "react";
import type { Theme } from "../lib/theme";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

const STEPS = ["Unggah rekaman", "Baca terjemahan", "Tanya AI"] as const;

const Eye = ({ off }: { off: boolean }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
    {off && <path d="M4 4l16 16" />}
  </svg>
);

export function AccessGate({ error, busy, onEnter, onGuide, theme, onTheme }: { error: string | null; busy: boolean; onEnter: (code: string) => void; onGuide: () => void; theme: Theme; onTheme: () => void }) {
  const [value, setValue] = useState("");
  const [show, setShow] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // After a wrong code, put the cursor back in the field so it can be corrected at once.
  useEffect(() => { if (error) input.current?.focus(); }, [error]);

  return (
    <main className="gate-screen">
      <div className="gate-hero">
        <Logo size={72} />
        <h1>EngLecture Buddy</h1>
        <p className="hint">Pahami materi kuliah berbahasa Inggris</p>
      </div>
      {/* The entrance fade lives on this wrapper, so the card never replays it when the error (and its shake) comes and goes. */}
      <div className="gate-rise" data-testid="gate-card">
      <form
        className={error ? "card gate shake" : "card gate"}
        onSubmit={(e) => { e.preventDefault(); if (!busy && value.trim()) onEnter(value.trim()); }}
      >
        <h2>Masuk ke kelas</h2>
        {error && <p role="alert" className="error">{error}</p>}
        <div className="gate-field">
          <input
            ref={input}
            data-tour="access-code"
            autoFocus
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            type={show ? "text" : "password"}
            placeholder="Kode akses kelas"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
          <button type="button" className="eye" aria-label={show ? "Sembunyikan kode" : "Tampilkan kode"} aria-pressed={show} onClick={() => setShow((v) => !v)}>
            <Eye off={show} />
          </button>
        </div>
        <p className="hint">Kode akses diberikan oleh ketua kelas atau dosen.</p>
        <button className="primary" type="submit" disabled={busy} data-tour="login-button">{busy ? "Memeriksa…" : "Masuk"}</button>
      </form>
      </div>
      <ol className="gate-steps" aria-label="Cara memakai">
        {STEPS.map((t, i) => <li key={t}>{i + 1} {t}</li>)}
      </ol>
      <button type="button" className="link-btn" data-tour="access-guide" onClick={onGuide}>Panduan dan batasan</button>
      <ThemeToggle className="link-btn" theme={theme} onToggle={onTheme} />
    </main>
  );
}
