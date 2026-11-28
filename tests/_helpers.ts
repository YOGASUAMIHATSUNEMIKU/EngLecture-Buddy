import type { Env } from "../functions/api/_shared";

export function fakeKV() {
  const m = new Map<string, string>();
  return { get: async (k: string) => m.get(k) ?? null, put: async (k: string, v: string) => void m.set(k, v), _m: m };
}

export function makeEnv(over: Partial<Env> = {}): Env {
  return {
    ACCESS_CODE: "kelas-d",
    GROQ_API_KEY: "g-key",
    GROQ_MODEL: "whisper-test",
    GEMINI_API_KEY: "gem-key",
    GEMINI_MODEL: "gemini-test",
    DAILY_AUDIO_SECONDS_CAP: "100000",
    BUDGET: fakeKV(),
    ...over,
  };
}

export function withFetch<T>(impl: (url: string, init?: any) => Promise<Response>, fn: () => Promise<T>) {
  const orig = globalThis.fetch;
  const calls: { url: string; init?: any }[] = [];
  globalThis.fetch = (async (url: any, init?: any) => {
    calls.push({ url: String(url), init });
    return impl(String(url), init);
  }) as any;
  return fn().then(
    (r) => { globalThis.fetch = orig; return { result: r, calls }; },
    (e) => { globalThis.fetch = orig; throw e; },
  );
}

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
