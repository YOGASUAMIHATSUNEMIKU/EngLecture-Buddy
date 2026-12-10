import { guardAnswer } from "./_guards";
import { buildChatPrompt } from "./_prompts";
import { badRequest, callGemini, checkAccess, jsonResponse, readJson, type Env } from "./_shared";
import { parseChatBody } from "./_validate";

export async function onRequestPost({ request, env }: { request: Request; env: Env }): Promise<Response> {
  const denied = checkAccess(request, env);
  if (denied) return denied;
  const body = parseChatBody(await readJson(request));
  if (!body) return badRequest();

  let text: string;
  try {
    text = await callGemini(env, buildChatPrompt(body.segments, body.question, body.history));
  } catch {
    return jsonResponse({ error: "Chat gagal. Coba lagi." }, 502);
  }
  let parsed: unknown = null;
  try { parsed = JSON.parse(text); } catch { /* guard turns it into "tidak ada di materi" */ }
  return jsonResponse(guardAnswer(parsed, body.segments.map((s) => s.start)));
}
