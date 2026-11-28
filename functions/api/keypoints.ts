import { guardKeyPoints } from "./_guards";
import { buildKeyPointsPrompt } from "./_prompts";
import { callGemini, checkAccess, jsonResponse, type Env } from "./_shared";

export async function onRequestPost({ request, env }: { request: Request; env: Env }): Promise<Response> {
  const denied = checkAccess(request, env);
  if (denied) return denied;
  const { segments } = (await request.json()) as { segments?: { start: number; en: string }[] };
  if (!segments?.length) return jsonResponse({ error: "Transkrip kosong." }, 400);
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(await callGemini(env, buildKeyPointsPrompt(segments)));
  } catch {
    return jsonResponse({ error: "Poin kunci gagal dibuat. Coba lagi." }, 502);
  }
  return jsonResponse({ points: guardKeyPoints(parsed, Math.max(...segments.map((s) => s.start))) });
}
