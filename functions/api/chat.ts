import { guardAnswer } from "./_guards";
import { buildChatPrompt } from "./_prompts";
import { callGemini, checkAccess, jsonResponse, type Env } from "./_shared";
import { NOT_IN_MATERIAL } from "../../src/config";

export async function onRequestPost({ request, env }: { request: Request; env: Env }): Promise<Response> {
  const denied = checkAccess(request, env);
  if (denied) return denied;
  const { question, segments } = (await request.json()) as { question?: string; segments?: { start: number; en: string }[] };
  if (!question || !question.trim() || !segments?.length) return jsonResponse({ error: "Pertanyaan kosong." }, 400);

  let text: string;
  try {
    text = await callGemini(env, buildChatPrompt(segments, question.trim()));
  } catch {
    return jsonResponse({ error: "Chat gagal. Coba lagi." }, 502);
  }
  let parsed: unknown = null;
  try { parsed = JSON.parse(text); } catch { /* guard turns it into "tidak ada di materi" */ }
  const maxSeconds = Math.max(...segments.map((s) => s.start));
  return jsonResponse(guardAnswer(parsed, maxSeconds) ?? { answer: NOT_IN_MATERIAL, sources: [] });
}
