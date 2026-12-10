import type { Theme } from "../lib/theme";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

const STEPS = ["Transkripsi", "Terjemahan", "Tanya Materi"] as const;

export function Header(p: { step: 1 | 2 | 3; onGuide: () => void; theme: Theme; onTheme: () => void }) {
  return (
    <header className="topbar">
      <div className="brand">
        <Logo size={44} />
        <div>
          <h1>EngLecture Buddy</h1>
          <p className="hint">Pahami materi kuliah berbahasa Inggris</p>
        </div>
      </div>
      <div className="topbar-actions">
      <ol className="steps" aria-label="Langkah">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const state = n < p.step ? "done" : n === p.step ? "current" : "next";
          return (
            <li key={label} className={`step ${state}`} aria-current={n === p.step ? "step" : undefined}>
              {n} {label}
            </li>
          );
        })}
      </ol>
      <ThemeToggle className="guide-btn" theme={p.theme} onToggle={p.onTheme} />
      <button className="guide-btn" onClick={p.onGuide}>Panduan</button>
      </div>
    </header>
  );
}
