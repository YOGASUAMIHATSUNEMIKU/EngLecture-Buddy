import { MAX_CHUNK_BYTES, MAX_CHUNK_SECONDS } from "../../src/config";
import { badRequest, checkAccess, consumeBudget, jsonResponse, refundBudget, type Env } from "./_shared";

const GROQ_URL = "https://api.groq.com/openai/v1/audio/transcriptions";

export async function onRequestPost({ request, env }: { request: Request; env: Env }): Promise<Response> {
  const denied = checkAccess(request, env);
  if (denied) return denied;

  let form: FormData;
  try { form = await request.formData(); } catch { return badRequest(); }
  const file = form.get("file");
  const offset = Number(form.get("offset") ?? 0);
  const duration = Number(form.get("durationSeconds"));
  if (!(file instanceof Blob) || !Number.isFinite(offset) || offset < 0) return badRequest();
  if (!Number.isFinite(duration) || duration <= 0 || duration > MAX_CHUNK_SECONDS) return badRequest();
  if (file.size > MAX_CHUNK_BYTES) return jsonResponse({ error: "Potongan audio terlalu besar." }, 413);

  if (!(await consumeBudget(env, duration))) {
    return jsonResponse({ error: "Batas pemakaian harian kelas sudah tercapai. Coba lagi besok." }, 429);
  }

  const out = new FormData();
  out.set("file", file, "chunk.wav");
  out.set("model", env.GROQ_MODEL);
  out.set("response_format", "verbose_json");
  out.set("language", "en");

  let res: Response;
  try {
    res = await fetch(GROQ_URL, { method: "POST", headers: { authorization: `Bearer ${env.GROQ_API_KEY}` }, body: out, signal: AbortSignal.timeout(60000) });
  } catch {
    await refundBudget(env, duration);
    return jsonResponse({ error: "Transkripsi gagal. Coba lagi." }, 502);
  }
  if (!res.ok) {
    await refundBudget(env, duration);
    if (res.status === 429) return jsonResponse({ error: "Layanan transkripsi sedang penuh. Coba lagi beberapa menit lagi." }, 429);
    return jsonResponse({ error: "Transkripsi gagal. Coba lagi." }, 502);
  }

  const data = (await res.json()) as { segments?: { start: number; end: number; text: string; no_speech_prob?: number; avg_logprob?: number }[] };
  const segments = (data.segments ?? []).map((s) => ({
    start: s.start + offset,
    end: s.end + offset,
    text: s.text.trim(),
    noSpeechProb: s.no_speech_prob,
    avgLogprob: s.avg_logprob,
  }));
  return jsonResponse({ segments });
}
