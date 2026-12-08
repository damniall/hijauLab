import { NextResponse, type NextRequest } from "next/server";
import { msg, zodMsg } from "@/lib/server/messages";
import { generateStructured } from "@/lib/ai/gemini";
import { ideasPrompt, ideasSystem } from "@/lib/ai/prompts";
import { aiErrorResponse, aiGuard, jsonError } from "@/lib/server/ai-guard";
import { aiIdeas, generateInput } from "@/lib/validation/schemas";
import { getLang } from "@/lib/i18n/server";
import type { Idea, WasteStream } from "@/lib/types";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const parsed = generateInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(await zodMsg(parsed.error), 400);

  const guard = await aiGuard("generate");
  if ("error" in guard) return guard.error;
  const { supabase, user } = guard;

  const { data: stream } = await supabase.from("waste_streams").select("*").eq("id", parsed.data.streamId).maybeSingle();
  if (!stream) return jsonError(await msg("err.unknownStream"), 400);
  const ws = stream as WasteStream;

  const lang = await getLang();
  let result;
  try {
    result = await generateStructured({
      schema: aiIdeas,
      system: ideasSystem(lang),
      prompt: ideasPrompt({ ...parsed.data, stream: ws.name_en }),
    });
  } catch (err) {
    return aiErrorResponse(err);
  }

  // Save right away so a refresh does not cost another AI call.
  const rows = result.ideas.slice(0, 5).map((idea) => ({
    ...idea,
    title: idea.title.slice(0, 120),
    concept: idea.concept.slice(0, 1500),
    customer: idea.customer.slice(0, 500),
    revenue_model: idea.revenue_model.slice(0, 500),
    impact: idea.impact.slice(0, 500),
    owner_id: user.id,
    stream_id: ws.id,
    source: "ai" as const,
  }));
  const { data: saved, error } = await supabase.from("ideas").insert(rows).select("*");
  if (error) return jsonError(await msg("err.ideasNotSaved"), 500);

  return NextResponse.json({ ideas: saved as Idea[] });
}
