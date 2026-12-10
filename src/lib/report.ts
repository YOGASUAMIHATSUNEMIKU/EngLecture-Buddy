import { jakartaDay } from "./limits";
import { quotaView, type Phase } from "./ui";
import type { Quota } from "./types";

// Set by build.mjs (esbuild define). Plain `tsx` runs have no such value.
declare const __BUILD_DATE__: string | undefined;
export const APP_BUILD: string = typeof __BUILD_DATE__ === "string" ? __BUILD_DATE__ : "dev";

export type ReportInput = { version: string; now: Date; userAgent: string; width: number; height: number; phase: Phase; errors: (string | null)[]; quota: Quota | null };

const PHASE: Record<Phase, string> = { idle: "menunggu", read: "membaca audio", transcribe: "transkripsi", translate: "terjemahan" };
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n) : s);

/** Plain text a student can send to whoever runs the app. Only the fields below go in: no access code, no recording, no lecture text. */
export function buildReport(i: ReportInput): string {
  const hhmm = i.now.toLocaleTimeString("sv-SE", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" });
  const errors = i.errors.filter((e): e is string => !!e).slice(0, 5).map((e) => `- ${cut(e, 300)}`);
  const lines = [
    "EngLecture Buddy: info masalah",
    `Versi: ${i.version}`,
    `Waktu: ${jakartaDay(i.now)} ${hhmm} WIB`,
    `Browser: ${cut(i.userAgent, 300)}`,
    `Layar: ${i.width} x ${i.height}`,
    `Tahap: ${PHASE[i.phase]}`,
  ];
  if (i.quota) { const v = quotaView(i.quota); lines.push(`Kuota audio hari ini: sisa ±${v.minutesLeft} menit dari ${v.capMinutes} menit`); }
  lines.push(errors.length ? `Pesan kesalahan:\n${errors.join("\n")}` : "Pesan kesalahan: tidak ada");
  lines.push("Tidak memuat isi rekaman atau kode akses.");
  return lines.join("\n");
}
