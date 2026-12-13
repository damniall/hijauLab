import { NextResponse, type NextRequest } from "next/server";
import { msg, zodMsg } from "@/lib/server/messages";
import { generateStructured } from "@/lib/ai/llm";
import { ideasSystem, translatePrompt } from "@/lib/ai/prompts";
import { aiErrorResponse, aiGuard, jsonError } from "@/lib/server/ai-guard";
import { aiIdea, translateInput } from "@/lib/validation/schemas";
import type { Idea } from "@/lib/types";

export const maxDuration = 60;

/** Rewrites one of the caller's ideas in the other language, in place. */
export async function POST(request: NextRequest) {
  const parsed = translateInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(await zodMsg(parsed.error), 400);

  // Counted with remixes: the ai_usage kind check only allows the existing kinds.
  const guard = await aiGuard("remix");
  if ("error" in guard) return guard.error;
  const { supabase } = guard;

  // RLS only returns the caller's own ideas.
  const { data } = await supabase.from("ideas").select("*").eq("id", parsed.data.ideaId).maybeSingle();
  if (!data) return jsonError(await msg("err.ideaNotFound"), 404);
  const original = data as Idea;

  let out;
  try {
    out = await generateStructured({
      schema: aiIdea,
      system: ideasSystem(parsed.data.to),
      prompt: translatePrompt(original, parsed.data.to),
    });
  } catch (err) {
    return aiErrorResponse(err);
  }

  const { data: saved, error } = await supabase
    .from("ideas")
    .update({
      title: out.title.slice(0, 120),
      concept: out.concept.slice(0, 1500),
      customer: out.customer.slice(0, 500),
      revenue_model: out.revenue_model.slice(0, 500),
      impact: out.impact.slice(0, 500),
    })
    .eq("id", original.id)
    .select("*")
    .single();
  if (error) return jsonError(await msg("err.ideasNotSaved"), 500);

  return NextResponse.json({ idea: saved as Idea });
}
