import { ConsentCheck } from "./ConsentCheck";

export function UploadPanel(p: {
  consent: boolean;
  onConsent: (v: boolean) => void;
  busy: boolean;
  status: string | null;
  error: string | null;
  onFile: (f: File) => void;
}) {
  return (
    <section className="card" data-testid="panel-input">
      <h2>Input Audio Kuliah</h2>
      <ConsentCheck checked={p.consent} onChange={p.onConsent} />
      <label className="upload">
        Upload Audio
        <input
          data-testid="file-input"
          type="file"
          accept=".mp3,.wav"
          disabled={!p.consent || p.busy}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) p.onFile(f); e.target.value = ""; }}
        />
      </label>
      <p className="hint">Format .mp3/.wav. Rekam langsung belum tersedia.</p>
      {p.status && <p role="status">{p.status}</p>}
      {p.error && <p role="alert" className="error">{p.error}</p>}
    </section>
  );
}
