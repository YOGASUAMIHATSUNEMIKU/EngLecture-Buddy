import { useRef } from "react";
import { dialogProps, useDialog } from "../lib/useDialog";
import { Logo } from "./Logo";

// Offered once to someone new, right after they enter the class. It never starts the guide by itself: the person chooses.
export function WelcomeDialog(p: { open: boolean; onStart: () => void; onSkip: () => void }) {
  const panelRef = useRef<HTMLElement>(null);
  const noReturn = useRef<HTMLElement | null>(null);
  useDialog(p.open, p.onSkip, panelRef, noReturn); // Esc = skip
  if (!p.open) return null;
  return (
    <div className="welcome-backdrop">
      <section className="card welcome" ref={panelRef} {...dialogProps(true, "welcome-title")}>
        <Logo size={56} />
        <h2 id="welcome-title">Selamat datang di EngLecture Buddy</h2>
        <p>Baru pertama kali di sini? Panduan singkat akan menyorot tiap bagian aplikasi satu per satu, sekitar 1 menit.</p>
        <p className="hint">Tidak wajib. Panduan bisa dibuka kapan saja lewat tombol Panduan di bagian atas.</p>
        <div className="welcome-actions">
          <button className="primary" data-autofocus onClick={p.onStart}>Mulai panduan (±1 menit)</button>
          <button onClick={p.onSkip}>Lewati dulu</button>
        </div>
      </section>
    </div>
  );
}
