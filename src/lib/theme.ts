// Light or dark look. A choice the person made is stored; without one the device setting decides.
export type Theme = "light" | "dark";
export const THEME_KEY = "englecture:theme";

type Store = Pick<Storage, "getItem" | "setItem">;
const defaultStore = (): Store | null => { try { return globalThis.localStorage ?? null; } catch { return null; } };

export const resolveTheme = (stored: string | null, prefersDark: boolean): Theme =>
  stored === "light" || stored === "dark" ? stored : prefersDark ? "dark" : "light";

/** The stored choice, or null when there is none or storage is blocked. */
export function readTheme(store: Store | null = defaultStore()): string | null {
  try { return store?.getItem(THEME_KEY) ?? null; } catch { return null; }
}

export function saveTheme(theme: Theme, store: Store | null = defaultStore()): void {
  try { store?.setItem(THEME_KEY, theme); } catch { /* blocked or full: the choice just lasts until the page closes */ }
}
