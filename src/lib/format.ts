const pad = (n: number) => String(n).padStart(2, "0");

export function formatMinute(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}

export function parseMinute(s: string): number {
  const [m, sec] = s.split(":").map(Number);
  return m * 60 + sec;
}
