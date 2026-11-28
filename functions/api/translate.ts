import { validateTranslations } from "./_guards";
import { buildTranslatePrompt } from "./_prompts";
import { callGemini, checkAccess, jsonResponse, type Env } from "./_shared";

const BATCH = 40;

async function translateBatch(env: Env, items: { idx: number; en: string }[], glossary: string[]) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const text = await callGemini(env, buildTranslatePrompt(items, glossary));
      return validateTranslations(items, JSON.parse(text));
    } catch {
      /* retry once */
    }
  }
  throw new Error("batch failed");
}

export async function onRequestPost({ request, env }: { request: Request; env: Env }): Promise<Response> {
  const denied = checkAccess(request, env);
  if (denied) return denied;
  const { segments, glossary } = (await request.json()) as { segments: { idx: number; en: string }[]; glossary: string[] };
  const translations: { idx: number; idn: string }[] = [];
  try {
    for (let i = 0; i < segments.length; i += BATCH) {
      translations.push(...(await translateBatch(env, segments.slice(i, i + BATCH), glossary)));
    }
  } catch {
    return jsonResponse({ error: "Terjemahan gagal. Coba lagi." }, 502);
  }
  return jsonResponse({ translations });
}
