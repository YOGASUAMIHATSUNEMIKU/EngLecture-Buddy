export type KV = { get(key: string): Promise<string | null>; put(key: string, value: string): Promise<void> };

export type Env = {
  ACCESS_CODE: string;
  GROQ_API_KEY: string;
  GROQ_MODEL: string;
  GEMINI_API_KEY: string;
  GEMINI_MODEL: string;
  DAILY_AUDIO_SECONDS_CAP: string;
  BUDGET: KV;
};

export const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export function checkAccess(req: Request, env: Env): Response | null {
  const code = req.headers.get("x-access-code");
  if (code && code === env.ACCESS_CODE) return null;
  return jsonResponse({ error: "Kode akses salah." }, 401);
}

export async function consumeBudget(env: Env, seconds: number, now: Date = new Date()): Promise<boolean> {
  const key = `budget:${now.toISOString().slice(0, 10)}`;
  const used = Number((await env.BUDGET.get(key)) ?? 0);
  if (used + seconds > Number(env.DAILY_AUDIO_SECONDS_CAP)) return false;
  await env.BUDGET.put(key, String(used + seconds));
  return true;
}
