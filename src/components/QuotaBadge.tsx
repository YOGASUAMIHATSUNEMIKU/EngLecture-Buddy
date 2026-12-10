import { quotaView } from "../lib/ui";
import { resetHint } from "../lib/limits";
import type { Quota } from "../lib/types";

// Hidden when the quota is unknown: never show a made-up number.
export function QuotaBadge(p: { quota: Quota | null }) {
  if (!p.quota) return null;
  const v = quotaView(p.quota);
  return (
    <div className="quota" data-tour="quota" data-level={v.level} data-testid="quota-badge">
      <p className="quota-title">Kuota audio hari ini (perkiraan, seluruh kelas)</p>
      <p className="quota-left">sisa ±{v.minutesLeft} menit dari {v.capMinutes} menit</p>
      <div className="quota-bar" role="progressbar" aria-label="Kuota terpakai" aria-valuemin={0} aria-valuemax={100} aria-valuenow={v.percentUsed}>
        <span style={{ width: `${v.percentUsed}%` }} />
      </div>
      {v.level === "empty" && <p className="quota-note">Kuota hari ini habis. Dihitung ulang pukul 00.00 WIB ({resetHint()}). Catatan tersimpan tetap bisa dibuka.</p>}
      <p className="hint">Groq juga memiliki batas per jam.</p>
    </div>
  );
}
