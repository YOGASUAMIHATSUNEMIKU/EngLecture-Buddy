import { useState } from "react";
import { MAX_AUDIO_SECONDS } from "../config";
import { AUDIO_ACCEPT, AUDIO_FORMAT_ERROR, isAcceptedAudio } from "../lib/audio";

export function Dropzone(p: { consent: boolean; busy: boolean; onFile: (f: File) => void; onError: (msg: string) => void }) {
  const [over, setOver] = useState(false);
  const disabled = !p.consent || p.busy;
  const accept = (f: File | undefined) => {
    if (!f) return;
    if (p.busy) return p.onError("Tunggu proses yang sedang berjalan selesai dulu.");
    if (!p.consent) return p.onError("Centang kotak persetujuan dulu sebelum memilih audio.");
    if (!isAcceptedAudio(f.name)) return p.onError(AUDIO_FORMAT_ERROR);
    p.onFile(f);
  };
  return (
    <div
      className={`dropzone${over ? " over" : ""}${disabled ? " off" : ""}`}
      data-testid="dropzone"
      data-tour="dropzone"
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); accept(e.dataTransfer?.files?.[0]); }}
    >
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
        <path d="M12 16V4m0 0-4 4m4-4 4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
      </svg>
      <strong>Seret rekaman kuliah ke sini</strong>
      <span className="hint">atau</span>
      <label className="upload" onClick={() => { if (!p.consent && !p.busy) p.onError("Centang kotak persetujuan dulu sebelum memilih audio."); }}>
        Pilih Berkas dari Komputer
        <input
          data-testid="file-input"
          type="file"
          accept={AUDIO_ACCEPT}
          disabled={disabled}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) p.onFile(f); e.target.value = ""; }}
        />
      </label>
      <span className="hint">Format .mp3/.wav/.m4a/.mp4, maks. {MAX_AUDIO_SECONDS / 60} menit dan 60 MB</span>
      {!p.consent && <span className="hint" data-testid="consent-hint">Centang kotak izin di atas dulu supaya tombol ini dan Rekam Langsung aktif.</span>}
    </div>
  );
}
