import type { Theme } from "../lib/theme";

// One fixed name ("Mode gelap") with a pressed state, so a screen reader hears "Mode gelap, toggle button, on/off".
export function ThemeToggle(p: { theme: Theme; onToggle: () => void; className: string }) {
  return (
    <button type="button" className={p.className} aria-pressed={p.theme === "dark"} onClick={p.onToggle}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ marginRight: 6, verticalAlign: "-2px" }}>
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
      </svg>
      Mode gelap
    </button>
  );
}
