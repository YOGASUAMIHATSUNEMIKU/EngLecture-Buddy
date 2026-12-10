import { checkAccess, jsonResponse, readBudgetUsed, type Env } from "./_shared";

// Read-only view of the shared daily audio counter. Anything unreadable means "unknown", never a made-up number.
export async function onRequestGet({ request, env }: { request: Request; env: Env }): Promise<Response> {
  const denied = checkAccess(request, env);
  if (denied) return denied;
  try {
    const cap = Number(env.DAILY_AUDIO_SECONDS_CAP);
    if (!Number.isFinite(cap) || cap <= 0) return jsonResponse({ available: false });
    const used = await readBudgetUsed(env);
    return jsonResponse({ available: true, capSeconds: cap, usedSeconds: used, remainingSeconds: Math.max(0, cap - used) });
  } catch {
    return jsonResponse({ available: false });
  }
}
