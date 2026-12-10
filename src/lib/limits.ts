import { MAX_UPLOADS_PER_DAY } from "../config";

type Store = Pick<Storage, "getItem" | "setItem">;
const KEY = "englecture:uploads";

export const jakartaDay = (d: Date = new Date()): string => d.toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });

// Jakarta has no daylight saving: UTC+7 all year. The server's day key flips at Jakarta midnight.
const DAY_MS = 24 * 60 * 60 * 1000;
const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;

/** How long until the daily quota starts over (next midnight WIB), in words: "±7 jam lagi" / "±30 menit lagi". */
export function resetHint(now: Date = new Date()): string {
  const left = DAY_MS - ((now.getTime() + JAKARTA_OFFSET_MS) % DAY_MS);
  const minutes = Math.max(1, Math.ceil(left / 60000));
  return minutes < 60 ? `±${minutes} menit lagi` : `±${Math.round(minutes / 60)} jam lagi`;
}

function read(store: Store | null, day: string): number {
  try {
    const v = JSON.parse(store?.getItem(KEY) ?? "null");
    return v && v.day === day && Number.isFinite(v.count) ? v.count : 0;
  } catch {
    return 0;
  }
}

export function canUpload(store: Store | null, now: Date = new Date()): boolean {
  return read(store, jakartaDay(now)) < MAX_UPLOADS_PER_DAY;
}

export function recordUpload(store: Store | null, now: Date = new Date()): void {
  try {
    const day = jakartaDay(now);
    store?.setItem(KEY, JSON.stringify({ day, count: read(store, day) + 1 }));
  } catch { /* soft limit only */ }
}
