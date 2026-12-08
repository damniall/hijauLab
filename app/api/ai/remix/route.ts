import { NextResponse, type NextRequest } from "next/server";
import { msg, zodMsg } from "@/lib/server/messages";
import { generateStructured } from "@/lib/ai/gemini";
import { ideasSystem, remixPrompt } from "@/lib/ai/prompts";
import { aiErrorResponse, aiGuard, jsonError } from "@/lib/server/ai-guard";
import { aiIdea, remixInput } from "@/lib/validation/schemas";
import { getLang } from "@/lib/i18n/server";
import type { Idea } from "@/lib/types";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const parsed = remixInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(await zodMsg(parsed.error), 400);

  const guard = await aiGuard("remix");
  if ("error" in guard) return guard.error;
  const { supabase, user } = guard;

  // RLS only returns the caller's own ideas.
  const { data } = await supabase.from("ideas").select("*").eq("id", parsed.data.ideaId).maybeSingle();
  if (!data) return jsonError(await msg("err.ideaNotFound"), 404);
  const original = data as Idea;

  const lang = await getLang();
  let remixed;
  try {
    remixed = await generateStructured({
      schema: aiIdea,
      system: ideasSystem(lang),
      prompt: remixPrompt(original, parsed.data.technique),
    });
  } catch (err) {
    return aiErrorResponse(err);
  }

  const { data: saved, error } = await supabase
    .from("ideas")
    .insert({
      title: remixed.title.slice(0, 120),
      concept: remixed.concept.slice(0, 1500),
      customer: remixed.customer.slice(0, 500),
      revenue_model: remixed.revenue_model.slice(0, 500),
      impact: remixed.impact.slice(0, 500),
      owner_id: user.id,
      stream_id: original.stream_id,
      source: "remix",
    })
    .select("*")
    .single();
  if (error) return jsonError(await msg("err.remixNotSaved"), 500);

  return NextResponse.json({ idea: saved as Idea });
}
