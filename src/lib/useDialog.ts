import { useEffect, useRef, type RefObject } from "react";

// Behaviour shared by every floating panel: the page behind stays still, focus starts inside and never leaves,
// Esc closes, and focus returns to the button that opened it.
export function useDialog(active: boolean, onClose: () => void, panelRef: RefObject<HTMLElement | null>, returnRef: RefObject<HTMLElement | null>) {
  const was = useRef(false);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!active) { if (was.current) returnRef.current?.focus(); was.current = false; return; }
    was.current = true;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const panel = panelRef.current;
    (panel?.querySelector<HTMLElement>("[data-autofocus]") ?? panel?.querySelector<HTMLElement>("button, input, a[href]"))?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close.current(); return; } // preventDefault: a search box would otherwise also wipe its text
      if (e.key !== "Tab" || !panelRef.current) return;
      const f = [...panelRef.current.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), textarea:not(:disabled), a[href]")];
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1], at = document.activeElement;
      if (e.shiftKey && (at === first || !panelRef.current.contains(at))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (at === last || !panelRef.current.contains(at))) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [active, panelRef, returnRef]);
}

// Props that turn a panel's <section> into an accessible dialog only while it is open.
export const dialogProps = (full: boolean, titleId: string) =>
  full ? ({ role: "dialog", "aria-modal": true, "aria-labelledby": titleId } as const) : {};
