import type { Quota, Segment } from "./types";
import { resetHint } from "./limits";

export type Phase = "idle" | "read" | "transcribe" | "translate";

const missingTranslation = (s: Segment) => !s.unclear && s.idn === null;

export function currentStep(phase: Phase, segments: Segment[] | null): 1 | 2 | 3 {
  if (phase === "translate") return 2;
  if (!segments) return 1;
  return segments.some(missingTranslation) ? 2 : 3;
}

export function processStages(phase: Phase): { label: string; state: "done" | "active" | "queued" }[] {
  const labels = ["Membaca audio", "Mengubah suara menjadi teks", "Menerjemahkan"];
  const active = { idle: -1, read: 0, transcribe: 1, translate: 2 }[phase];
  return labels.map((label, i) => ({ label, state: active < 0 ? "queued" : i < active ? "done" : i === active ? "active" : "queued" }));
}

export function filterSegments(segments: Segment[], query: string): Segment[] {
  const q = query.trim().toLowerCase();
  if (!q) return segments;
  return segments.filter((s) => !s.unclear && (s.en.toLowerCase().includes(q) || (s.idn ?? "").toLowerCase().includes(q)));
}

export function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

export function activeSegmentIdx(segments: Segment[], seconds: number): number | null {
  if (!segments.length) return null;
  const hit = [...segments].reverse().find((s) => s.start <= seconds);
  return (hit ?? segments[0]).idx;
}

export function quotaView(q: Quota): { percentUsed: number; minutesLeft: number; capMinutes: number; level: "ok" | "low" | "empty" } {
  const percentUsed = Math.min(100, Math.round((q.usedSeconds / q.capSeconds) * 100));
  const level = q.remainingSeconds <= 0 ? "empty" : q.remainingSeconds / q.capSeconds <= 0.2 ? "low" : "ok";
  return { percentUsed, minutesLeft: Math.floor(q.remainingSeconds / 60), capMinutes: Math.floor(q.capSeconds / 60), level };
}

export function quotaBlock(q: Quota | null, durationSeconds: number, now: Date = new Date()): string | null {
  if (!q || durationSeconds <= q.remainingSeconds) return null;
  return `Kuota hari ini tinggal ±${quotaView(q).minutesLeft} menit, rekaman ini ${Math.ceil(durationSeconds / 60)} menit. Kuota dihitung ulang pukul 00.00 WIB (${resetHint(now)}). Sementara itu, pakai rekaman yang lebih pendek atau buka catatan tersimpan.`;
}
