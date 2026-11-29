import { validateTranslations } from "./_guards";
import { buildTranslatePrompt } from "./_prompts";
import { badRequest, callGemini, checkAccess, jsonResponse, readJson, type Env } from "./_shared";
import { parseTranslateBody } from "./_validate";

export async function onRequestPost({ request, env }: { request: Request; env: Env }): Promise<Response> {
  const denied = checkAccess(request, env);
  if (denied) return denied;
  const body = parseTranslateBody(await readJson(request));
  if (!body) return badRequest();

  // One batch per request (client batches); retry once if Gemini's answer is broken or incomplete.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const text = await callGemini(env, buildTranslatePrompt(body.segments, body.glossary));
      return jsonResponse({ translations: validateTranslations(body.segments, JSON.parse(text)) });
    } catch {
      /* retry once */
    }
  }
  return jsonResponse({ error: "Terjemahan gagal. Coba lagi." }, 502);
}
