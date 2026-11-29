import { MAX_UPLOADS_PER_DAY } from "../config";

type Store = Pick<Storage, "getItem" | "setItem">;
const KEY = "englecture:uploads";

export const jakartaDay = (d: Date = new Date()): string => d.toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });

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
