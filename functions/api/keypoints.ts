import { guardKeyPoints } from "./_guards";
import { buildKeyPointsPrompt } from "./_prompts";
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
    parsed = JSON.parse(await callGemini(env, buildKeyPointsPrompt(segments)));
  } catch {
    return jsonResponse({ error: "Poin kunci gagal dibuat. Coba lagi." }, 502);
  }
  return jsonResponse({ points: guardKeyPoints(parsed, segments.map((s) => s.start)) });
}
