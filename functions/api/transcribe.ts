import { checkAccess, consumeBudget, jsonResponse, type Env } from "./_shared";

const GROQ_URL = "https://api.groq.com/openai/v1/audio/transcriptions";

export async function onRequestPost({ request, env }: { request: Request; env: Env }): Promise<Response> {
  const denied = checkAccess(request, env);
  if (denied) return denied;

  const form = await request.formData();
  const file = form.get("file");
  const offset = Number(form.get("offset") ?? 0);
  const duration = Number(form.get("durationSeconds") ?? 0);
  if (!(file instanceof Blob)) return jsonResponse({ error: "Berkas audio tidak ditemukan." }, 400);

  if (!(await consumeBudget(env, duration))) {
    return jsonResponse({ error: "Batas pemakaian harian kelas sudah tercapai. Coba lagi besok." }, 429);
  }

  const out = new FormData();
  out.set("file", file, "chunk.wav");
  out.set("model", env.GROQ_MODEL);
  out.set("response_format", "verbose_json");
  out.set("language", "en");

  const res = await fetch(GROQ_URL, { method: "POST", headers: { authorization: `Bearer ${env.GROQ_API_KEY}` }, body: out });
  if (!res.ok) return jsonResponse({ error: "Transkripsi gagal. Coba lagi." }, 502);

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
