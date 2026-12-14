type Reader = Pick<Storage, "getItem">;
type Writer = Pick<Storage, "setItem">;

export const TOUR_SEEN_KEY = "englecture:tour-seen";

/**
 * True only for a browser that has never been shown the interactive guide.
 * If the browser cannot remember (private mode, blocked storage) this is false: the guide would otherwise open on every visit.
 */
export function isFirstVisit(store: Reader | null): boolean {
  try {
    return store !== null && store.getItem(TOUR_SEEN_KEY) === null;
  } catch {
    return false;
  }
}

export function markTourSeen(store: Writer | null): void {
  try { store?.setItem(TOUR_SEEN_KEY, "1"); } catch { /* the guide is only a convenience */ }
}
