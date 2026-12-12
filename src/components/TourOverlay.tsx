import { useEffect, useLayoutEffect, useRef, useState } from "react";

export type TourStep = {
  target: string;
  title: string;
  text: string;
};

export type Side = "below" | "above" | "right" | "left" | "dock";
type Box = { left: number; top: number; right: number; bottom: number };

const GAP = 16;      // space between the spotlight and the bubble
const EDGE = 12;     // minimum distance to the screen edge
const GLOW = 14;     // the spotlight border sticks out this far from the target

/**
 * Picks where the bubble goes so it never covers the highlighted element.
 * Tries below, above, right, then left; "dock" means nothing fits (the target is taller than the screen),
 * and the caller then scrolls the target to the top so its beginning stays visible above the bubble.
 */
export function placeBubble(r: Box, bw: number, bh: number, vw: number, vh: number): { left: number; top: number; side: Side } {
  const clampX = (x: number) => Math.max(EDGE, Math.min(vw - bw - EDGE, x));
  const clampY = (y: number) => Math.max(EDGE, Math.min(vh - bh - EDGE, y));
  const cx = r.left + (r.right - r.left) / 2 - bw / 2;
  const cy = r.top + (r.bottom - r.top) / 2 - bh / 2;
  const hit = (left: number, top: number) =>
    left < r.right + GLOW && left + bw > r.left - GLOW && top < r.bottom + GLOW && top + bh > r.top - GLOW;
  const tries: { left: number; top: number; side: Side }[] = [
    { left: clampX(cx), top: r.bottom + GAP, side: "below" },
    { left: clampX(cx), top: r.top - GAP - bh, side: "above" },
    { left: r.right + GAP, top: clampY(cy), side: "right" },
    { left: r.left - GAP - bw, top: clampY(cy), side: "left" },
  ];
  for (const t of tries) {
    const inside = t.left >= EDGE && t.top >= EDGE && t.left + bw <= vw - EDGE && t.top + bh <= vh - EDGE;
    if (inside && !hit(t.left, t.top)) return t;
  }
  return { left: clampX(cx), top: Math.max(EDGE, vh - bh - EDGE), side: "dock" };
}

export function TourOverlay(p: { open: boolean; steps: TourStep[]; onClose: () => void; onFullGuide?: () => void }) {
  const [idx, setIdx] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const [bubbleH, setBubbleH] = useState(230);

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
    // A target taller than the screen cannot sit beside the bubble: show its beginning and dock the bubble at the bottom.
    const settle = window.setTimeout(() => {
      const r = target!.getBoundingClientRect();
      const bw = Math.min(360, window.innerWidth - 24);
      const bh = bubbleRef.current?.offsetHeight ?? 230;
      if (placeBubble(r, bw, bh, window.innerWidth, window.innerHeight).side === "dock" && Math.abs(r.top - 12) > 2) {
        window.scrollBy({ top: r.top - 12, behavior: "auto" });
      }
    }, 450);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") p.onClose();
      if (e.key === "ArrowRight") setIdx((n) => Math.min(n + 1, p.steps.length - 1));
      if (e.key === "ArrowLeft") setIdx((n) => Math.max(n - 1, 0));
    };
    window.addEventListener("keydown", onKey);

    return () => {
      window.clearTimeout(settle);
      target?.classList.remove("tour-target");
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [p.open, p.steps, idx, p.onClose]);

  // The real height changes with the text, the "Panduan Lengkap" button and the screen width, so measure it.
  useLayoutEffect(() => {
    if (!p.open) return;
    const h = bubbleRef.current?.offsetHeight;
    if (h && Math.abs(h - bubbleH) > 1) setBubbleH(h);
  });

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
  let side: Side = "below";
  if (rect) {
    ({ left, top, side } = placeBubble(rect, bubbleWidth, bubbleH, window.innerWidth, window.innerHeight));
  }

  const finish = idx === p.steps.length - 1;
  return (
    <>
      <div className="tour-backdrop" aria-hidden="true" />
      {rect && <div className="tour-cutout" style={{ left: rect.left - 7, top: rect.top - 7, width: rect.width + 14, height: rect.height + 14 }} aria-hidden="true" />}
      <div ref={bubbleRef} className="tour-bubble" role="dialog" aria-modal="true" aria-label="Panduan langkah demi langkah" data-side={side} style={{ left, top, width: bubbleWidth }}>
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
