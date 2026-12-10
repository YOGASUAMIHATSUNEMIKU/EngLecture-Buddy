import { useEffect, useRef, useState } from "react";

export type TourStep = {
  target: string;
  title: string;
  text: string;
};

export function TourOverlay(p: { open: boolean; steps: TourStep[]; onClose: () => void; onFullGuide?: () => void }) {
  const [idx, setIdx] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!p.open) return;
    setIdx(0);
  }, [p.open, p.steps]);

  useEffect(() => {
    if (!p.open) return;
    let step = p.steps[idx];
    if (!step) return;

    const elements = [...document.querySelectorAll<HTMLElement>("[data-tour]")];
    elements.forEach((el) => el.classList.remove("tour-target"));

    let target = document.querySelector<HTMLElement>(step.target);
    if (!target) {
      const next = p.steps.findIndex((s, i) => i >= idx && document.querySelector(s.target));
      if (next >= 0) {
        setIdx(next);
        return;
      }
    }
    if (!target) return;

    target.classList.add("tour-target");
    target.scrollIntoView({ block: "center", behavior: "smooth" });

    const update = () => setRect(target!.getBoundingClientRect());
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") p.onClose();
      if (e.key === "ArrowRight") setIdx((n) => Math.min(n + 1, p.steps.length - 1));
      if (e.key === "ArrowLeft") setIdx((n) => Math.max(n - 1, 0));
    };
    window.addEventListener("keydown", onKey);

    return () => {
      target?.classList.remove("tour-target");
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [p.open, p.steps, idx, p.onClose]);

  useEffect(() => {
    if (!p.open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.setTimeout(() => bubbleRef.current?.querySelector<HTMLButtonElement>(".primary")?.focus(), 0);
    return () => { document.body.style.overflow = previous; };
  }, [p.open]);

  if (!p.open) return null;
  const step = p.steps[idx];
  if (!step) return null;

  const bubbleWidth = Math.min(360, window.innerWidth - 24);
  let left = 12;
  let top = 12;
  if (rect) {
    left = Math.max(12, Math.min(window.innerWidth - bubbleWidth - 12, rect.left + rect.width / 2 - bubbleWidth / 2));
    const below = rect.bottom + 16;
    top = below + 170 < window.innerHeight ? below : Math.max(12, rect.top - 186);
  }

  const finish = idx === p.steps.length - 1;
  return (
    <>
      <div className="tour-backdrop" aria-hidden="true" />
      {rect && <div className="tour-cutout" style={{ left: rect.left - 7, top: rect.top - 7, width: rect.width + 14, height: rect.height + 14 }} aria-hidden="true" />}
      <div ref={bubbleRef} className="tour-bubble" role="dialog" aria-modal="true" aria-label="Panduan langkah demi langkah" style={{ left, top, width: bubbleWidth }}>
        <div className="tour-kicker">Langkah {idx + 1} dari {p.steps.length}</div>
        <h3>{step.title}</h3>
        <p>{step.text}</p>
        <div className="tour-actions">
          <button type="button" onClick={p.onClose}>Lewati</button>
          <span />
          {idx > 0 && <button type="button" onClick={() => setIdx((n) => n - 1)}>Kembali</button>}
          <button type="button" className="primary" onClick={() => finish ? p.onClose() : setIdx((n) => n + 1)}>{finish ? "Selesai" : "Lanjut"}</button>
        </div>
        {p.onFullGuide && (
          <div className="tour-full-guide">
            <button type="button" onClick={p.onFullGuide}>Akses Panduan Lengkap</button>
          </div>
        )}
      </div>
    </>
  );
}
