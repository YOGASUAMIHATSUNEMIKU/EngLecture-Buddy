import { jakartaDay } from "../../src/lib/limits";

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

export const badRequest = () => jsonResponse({ error: "Permintaan tidak valid." }, 400);

export function safeEqual(a: string, b: string): boolean {
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  let diff = ea.length ^ eb.length;
  for (let i = 0; i < Math.max(ea.length, eb.length); i++) diff |= (ea[i] ?? 0) ^ (eb[i] ?? 0);
  return diff === 0;
}

export function checkAccess(req: Request, env: Env): Response | null {
  const code = req.headers.get("x-access-code");
  if (code && env.ACCESS_CODE && safeEqual(code, env.ACCESS_CODE)) return null;
  return jsonResponse({ error: "Kode akses salah." }, 401);
}

export async function readJson(req: Request): Promise<unknown | null> {
  try { return await req.json(); } catch { return null; }
}

// Soft daily cap (KV is not atomic and rate-limits writes per key; see README). Fails open if KV errors:
// Groq's own limits are the hard stop.
const budgetKey = (now: Date) => `budget:${jakartaDay(now)}`;
const readUsed = async (env: Env, key: string) => {
  const n = Number((await env.BUDGET.get(key)) ?? 0);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

// Throws when KV fails or the binding is missing, so callers can tell "unknown" from "zero".
export const readBudgetUsed = (env: Env, now: Date = new Date()): Promise<number> => readUsed(env, budgetKey(now));

export async function consumeBudget(env: Env, seconds: number, now: Date = new Date()): Promise<boolean> {
  if (!Number.isFinite(seconds) || seconds <= 0) return false;
  try {
    const key = budgetKey(now);
    const used = await readUsed(env, key);
    if (used + seconds > Number(env.DAILY_AUDIO_SECONDS_CAP)) return false;
    await env.BUDGET.put(key, String(used + seconds));
    return true;
  } catch {
    return true;
  }
}

export async function refundBudget(env: Env, seconds: number, now: Date = new Date()): Promise<void> {
  try {
    const key = budgetKey(now);
    await env.BUDGET.put(key, String(Math.max(0, (await readUsed(env, key)) - seconds)));
  } catch { /* best effort */ }
}

export async function callGemini(env: Env, prompt: string): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json" } }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}`);
  const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
}
