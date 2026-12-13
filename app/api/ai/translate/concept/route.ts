import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { msg, zodMsg } from "@/lib/server/messages";
import { generateStructured } from "@/lib/ai/llm";
import { ideasSystem, translateConceptPrompt } from "@/lib/ai/prompts";
import { aiErrorResponse, aiGuard, jsonError } from "@/lib/server/ai-guard";
import { aiConceptText, translateConceptInput } from "@/lib/validation/schemas";
import type { Concept } from "@/lib/types";

export const maxDuration = 60;

const EMPTY_CANVAS = { inputs: "", waste_reused: "", customers: "", revenue: "", cost: "" };

/** Translates one of the caller's concept cards into the other language and stores it beside the original. */
export async function POST(request: NextRequest) {
  const parsed = translateConceptInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(await zodMsg(parsed.error), 400);

  // Counted with remixes: the ai_usage kind check only allows the existing kinds.
  const guard = await aiGuard("remix");
  if ("error" in guard) return guard.error;
  const { supabase, user } = guard;

  const { data } = await supabase
    .from("concepts")
    .select("*")
    .eq("id", parsed.data.conceptId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!data) return jsonError(await msg("err.invalid"), 404);
  const c = data as Concept;

  let out;
  try {
    out = await generateStructured({
      schema: aiConceptText,
      system: ideasSystem(parsed.data.to),
      prompt: translateConceptPrompt(
        { title: c.title, problem: c.problem, solution: c.solution, impact: c.impact ?? "", canvas: { ...EMPTY_CANVAS, ...(c.canvas ?? {}) } },
        parsed.data.to,
      ),
    });
  } catch (err) {
    return aiErrorResponse(err);
  }

  const cut = (s: string, n: number) => s.trim().slice(0, n);
  const text = {
    title: cut(out.title, 120) || c.title,
    problem: cut(out.problem, 800) || c.problem,
    solution: cut(out.solution, 800) || c.solution,
    impact: cut(out.impact, 500),
    canvas: {
      inputs: cut(out.canvas.inputs, 300),
      waste_reused: cut(out.canvas.waste_reused, 300),
      customers: cut(out.canvas.customers, 300),
      revenue: cut(out.canvas.revenue, 300),
      cost: cut(out.canvas.cost, 300),
    },
  };

  // Keep the owner's text and store the other language next to it, so voters see their own.
  const { error } = await supabase
    .from("concepts")
    .update({ translations: { ...(c.translations ?? {}), [parsed.data.to]: text } })
    .eq("id", c.id)
    .eq("owner_id", user.id);
  if (error) {
    // Before migration 0004 there is no translations column: fall back to rewriting in place.
    const { error: fallbackError } = await supabase
      .from("concepts")
      .update({ ...text, canvas: c.canvas ? text.canvas : null })
      .eq("id", c.id)
      .eq("owner_id", user.id);
    if (fallbackError) return jsonError(await msg("err.updateConcept"), 500);
  }

  revalidatePath(`/concepts/${c.id}`);
  revalidatePath(`/validate/${c.id}`);
  revalidatePath("/generate");
  return NextResponse.json({ ok: true });
}
