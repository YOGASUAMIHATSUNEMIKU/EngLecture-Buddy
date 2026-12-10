import { useEffect, useState } from "react";
import { readTheme, resolveTheme, saveTheme, type Theme } from "./theme";

const query = (): MediaQueryList | null => { try { return window.matchMedia("(prefers-color-scheme: dark)"); } catch { return null; } };

/** [theme, toggle]. Follows the device until the person picks one; the pick is kept. Sets data-theme on <html>. */
export function useTheme(): [Theme, () => void] {
  const [chosen, setChosen] = useState<Theme | null>(() => { const s = readTheme(); return s === "light" || s === "dark" ? s : null; });
  const [deviceDark, setDeviceDark] = useState(() => !!query()?.matches);
  useEffect(() => {
    const mq = query();
    if (!mq) return;
    const on = () => setDeviceDark(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const theme = resolveTheme(chosen, deviceDark);
  useEffect(() => { document.documentElement.setAttribute("data-theme", theme); }, [theme]);
  const toggle = () => { const next: Theme = theme === "dark" ? "light" : "dark"; setChosen(next); saveTheme(next); };
  return [theme, toggle];
}
