import { guardSections } from "./_guards";
import { buildSectionsPrompt } from "./_prompts";
import { badRequest, callGemini, checkAccess, jsonResponse, readJson, type Env } from "./_shared";
import { parseTimedSegments } from "./_validate";

export async function onRequestPost({ request, env }: { request: Request; env: Env }): Promise<Response> {
  const denied = checkAccess(request, env);
  if (denied) return denied;
  const raw = (await readJson(request)) as { segments?: unknown } | null;
  const segments = parseTimedSegments(raw?.segments);
  if (!segments) return badRequest();
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(await callGemini(env, buildSectionsPrompt(segments)));
  } catch {
    return jsonResponse({ error: "Ringkasan per bagian gagal dibuat. Coba lagi." }, 502);
  }
  const found = guardSections(parsed, segments.map((s) => s.start));
  // An empty answer means "nothing to split"; items that all fail the guard mean the model answered badly, so ask to retry.
  if (!found.length && Array.isArray(parsed) && parsed.length) return jsonResponse({ error: "Ringkasan per bagian gagal dibuat. Coba lagi." }, 502);
  return jsonResponse({ sections: found });
}
