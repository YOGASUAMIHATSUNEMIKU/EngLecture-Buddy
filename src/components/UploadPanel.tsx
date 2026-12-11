import { ConsentCheck } from "./ConsentCheck";
import { Dropzone } from "./Dropzone";
import { formatMinute } from "../lib/format";
import { formatSize } from "../lib/ui";
import type { Quota } from "../lib/types";
import { QuotaBadge } from "./QuotaBadge";
import { RecordPanel } from "./RecordPanel";

export function UploadPanel(p: {
  consent: boolean;
  onConsent: (v: boolean) => void;
  busy: boolean;
  status: string | null;
  error: string | null;
  onFile: (f: File) => void;
  onError: (msg: string) => void;
  file: { name: string; size: number; duration: number } | null;
  extraTerms: string;
  onExtraTerms: (t: string) => void;
  quota: Quota | null;
  resume: { done: number; total: number } | null;
  onResume: () => void;
}) {
  return (
    <section className="card" data-tour="upload-panel" data-testid="panel-input">
      <h2>Input Audio Kuliah</h2>
      <ConsentCheck checked={p.consent} onChange={p.onConsent} />
      <label className="terms" data-tour="extra-terms">
        Istilah tambahan (pisahkan dengan koma)
        <input value={p.extraTerms} onChange={(e) => p.onExtraTerms(e.target.value)} placeholder="mis. pointer, heap" />
      </label>
      <QuotaBadge quota={p.quota} />
      <Dropzone consent={p.consent} busy={p.busy} onFile={p.onFile} onError={p.onError} />
      <RecordPanel consent={p.consent} busy={p.busy} onFile={p.onFile} onError={p.onError} />
      {p.file && (
        <div className="fileinfo" data-testid="file-info">
          <strong>{p.file.name}</strong>
          <span className="hint">{formatSize(p.file.size)} · {formatMinute(p.file.duration)}</span>
        </div>
      )}
      {p.error && <p role="alert" className="error">{p.error}</p>}
      {p.resume && !p.busy && (
        <button className="primary resume" disabled={!p.consent} title={p.consent ? undefined : "Centang izin merekam dulu"} onClick={p.onResume}>Lanjutkan dari potongan {p.resume.done + 1} dari {p.resume.total}</button>
      )}
    </section>
  );
}
