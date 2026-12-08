import "server-only";
import { msg } from "@/lib/server/messages";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { verifiedUser, type SessionUser } from "@/lib/server/auth";
import { createClient } from "@/lib/supabase/server";
import { AI_LIMIT_PER_HOUR, CHAT_LIMIT_PER_HOUR } from "@/lib/config";
import { isQuotaError } from "@/lib/ai/gemini";

type Kind = "generate" | "remix" | "report" | "chat";

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

/**
 * Every AI route: require a user, enforce the per-user hourly limit, and log
 * the attempt. Returns either a ready error response or the user context.
 */
export async function aiGuard(
  kind: Kind,
): Promise<{ error: NextResponse } | { supabase: SupabaseClient; user: SessionUser }> {
  const supabase = await createClient();
  const user = await verifiedUser(supabase);
  if (!user) return { error: jsonError(await msg("err.notSignedIn"), 401) };

  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count } = await supabase
    .from("ai_usage")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("kind", kind)
    .gte("created_at", since);
  const limit = kind === "chat" ? CHAT_LIMIT_PER_HOUR : AI_LIMIT_PER_HOUR;
  if ((count ?? 0) >= limit) {
    return { error: jsonError(await msg("err.aiLimit", { n: limit }), 429) };
  }

  await supabase.from("ai_usage").insert({ user_id: user.id, kind });
  return { supabase, user };
}

/** Friendly message for AI failures; never leak a stack trace. */
export async function aiErrorResponse(err: unknown) {
  if (isQuotaError(err)) return jsonError(await msg("err.aiBusy"), 429);
  console.error("AI request failed", err instanceof Error ? err.message : err);
  return jsonError(await msg("err.aiFailed"), 502);
}
