import { useEffect, useRef, useState } from "react";
import { MAX_AUDIO_SECONDS } from "../config";
import { formatMinute } from "../lib/format";
import { Recorder, explainMicError } from "../lib/recorder";

export function RecordPanel(p: { consent: boolean; busy: boolean; onFile: (f: File) => void; onError: (msg: string) => void }) {
  const rec = useRef<Recorder | null>(null);
  const [state, setState] = useState<"idle" | "starting" | "recording" | "paused">("idle");
  const [seconds, setSeconds] = useState(0);
  const [level, setLevel] = useState(0);
  const [hidden, setHidden] = useState(false);
  const wake = useRef<{ release: () => Promise<void> } | null>(null);

  const stopTimers = () => { void wake.current?.release().catch(() => {}); wake.current = null; };
  useEffect(() => () => { rec.current?.cancel(); stopTimers(); }, []);

  useEffect(() => {
    if (state !== "recording" && state !== "paused") return;
    const t = setInterval(() => { const r = rec.current; if (r) { setSeconds(r.seconds); setLevel(r.level); } }, 250);
    const vis = () => setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", vis); };
  }, [state]);

  const finish = () => {
    const r = rec.current; if (!r) return;
    try {
      const file = r.stop();
      stopTimers(); setState("idle"); setSeconds(0); setHidden(false);
      p.onFile(file);
    } catch (e) {
      stopTimers(); setState("idle"); setSeconds(0);
      p.onError(explainMicError(e));
    }
  };

  const start = async () => {
    if (!p.consent) return p.onError("Centang kotak persetujuan dulu sebelum merekam.");
    if (p.busy) return p.onError("Tunggu proses yang sedang berjalan selesai dulu.");
    const r = new Recorder();
    r.onLimit = () => finish();
    rec.current = r;
    setState("starting");
    try {
      await r.start();
      try { wake.current = await (navigator as any).wakeLock?.request("screen"); } catch { /* optional */ }
      setSeconds(0); setState("recording");
    } catch (e) {
      rec.current = null; setState("idle");
      p.onError(explainMicError(e));
    }
  };

  const cancel = () => { rec.current?.cancel(); rec.current = null; stopTimers(); setState("idle"); setSeconds(0); setHidden(false); };
  const toggle = () => {
    const r = rec.current; if (!r) return;
    if (state === "recording") { r.pause(); setState("paused"); } else { r.resume(); setState("recording"); }
  };

  if (state === "idle" || state === "starting") {
    return (
      <div className="record" data-testid="record-panel" data-tour="record">
        <button type="button" className="rec-start" data-testid="record-start" disabled={!p.consent || p.busy || state === "starting"} title={p.consent ? undefined : "Centang izin merekam dulu"} onClick={start}>
          <span className="rec-dot" aria-hidden="true" />{state === "starting" ? "Menyalakan mikrofon…" : "Rekam Langsung"}
        </button>
        <span className="hint">Maks. {MAX_AUDIO_SECONDS / 60} menit. Biarkan tab ini terbuka dan layar menyala selama merekam.</span>
      </div>
    );
  }
  return (
    <div className="record live" data-testid="record-panel" role="group" aria-label="Perekaman berjalan">
      <div className="rec-row">
        <span className={`rec-dot${state === "recording" ? " on" : ""}`} aria-hidden="true" />
        <strong data-testid="record-timer" aria-live="off">{formatMinute(seconds)} / {formatMinute(MAX_AUDIO_SECONDS)}</strong>
        <span className="rec-state">{state === "recording" ? "Merekam" : "Dijeda"}</span>
      </div>
      <div className="rec-meter" aria-hidden="true"><span style={{ width: `${Math.round(level * 100)}%` }} /></div>
      {hidden && <p className="error" role="alert">Tab ini sedang tidak terlihat. Di HP, rekaman bisa terputus saat layar mati. Kembali ke tab ini.</p>}
      <div className="rec-actions">
        <button type="button" data-testid="record-pause" onClick={toggle}>{state === "recording" ? "Jeda" : "Lanjut"}</button>
        <button type="button" className="primary" data-testid="record-stop" onClick={finish}>Selesai dan Proses</button>
        <button type="button" data-testid="record-cancel" onClick={cancel}>Batal</button>
      </div>
    </div>
  );
}
