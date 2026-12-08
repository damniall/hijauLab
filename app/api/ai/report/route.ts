import { NextResponse, type NextRequest } from "next/server";
import { msg, zodMsg } from "@/lib/server/messages";
import { generateStructured } from "@/lib/ai/gemini";
import { reportPrompt, reportSystem } from "@/lib/ai/prompts";
import { aiGuard, jsonError } from "@/lib/server/ai-guard";
import { ruleBasedReport } from "@/lib/ai/fallback";
import { aiReport, reportInput, type AiReport } from "@/lib/validation/schemas";
import { getLang } from "@/lib/i18n/server";
import { MIN_VOTES } from "@/lib/config";
import type { Concept, ConceptStats, Report } from "@/lib/types";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const parsed = reportInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(await zodMsg(parsed.error), 400);

  const guard = await aiGuard("report");
  if ("error" in guard) return guard.error;
  const { supabase, user } = guard;

  const { data } = await supabase.from("concepts").select("*").eq("id", parsed.data.conceptId).maybeSingle();
  const concept = data as Concept | null;
  if (!concept || concept.owner_id !== user.id) return jsonError(await msg("err.conceptNotFound"), 404);

  // Real numbers are computed in the database, never by the AI.
  const { data: statsData, error: statsError } = await supabase.rpc("concept_stats", { p_concept: concept.id });
  if (statsError || !statsData) return jsonError(await msg("err.loadResults"), 500);
  const stats = statsData as ConceptStats;

  if (stats.total_votes < MIN_VOTES) {
    return jsonError(await msg("dash.locked", { n: MIN_VOTES, v: stats.total_votes }), 400);
  }

  const medianPrice = stats.median_price === null ? null : Math.round(stats.median_price * 100) / 100;
  const lang = await getLang();
  let ai: AiReport;
  let source: "ai" | "rules" = "ai";
  try {
    ai = await generateStructured({
      schema: aiReport,
      system: reportSystem(lang),
      prompt: reportPrompt({
        title: concept.title,
        problem: concept.problem,
        solution: concept.solution,
        priceMin: Number(concept.price_min),
        priceMax: Number(concept.price_max),
        impact: concept.impact,
        canvas: concept.canvas ? JSON.stringify(concept.canvas) : "not provided",
        totalVotes: stats.total_votes,
        yesVotes: stats.yes_votes,
        demandScore: Number(stats.demand_score),
        medianPrice,
        priceCount: stats.prices.length,
        frequency: stats.frequency,
        topStates: stats.states.slice(0, 5).map((s) => `${s.state} ${s.votes} (${s.yes} yes)`).join(", "),
        interestCount: stats.interest_count,
        reasons: stats.reasons.slice(0, 15),
      }),
    });
  } catch (err) {
    // Every model busy: write the report from the numbers with fixed rules, so
    // the founder (and a live demo) still gets a verdict.
    console.error("AI report failed, using rule-based report", err instanceof Error ? err.message : err);
    ai = ruleBasedReport({ title: concept.title, priceMin: Number(concept.price_min), priceMax: Number(concept.price_max), stats, lang });
    source = "rules";
  }

  const { data: saved, error } = await supabase
    .from("reports")
    .insert({
      concept_id: concept.id,
      demand_score: Number(stats.demand_score),
      vote_count: stats.total_votes,
      median_price: medianPrice,
      verdict: ai.verdict,
      summary: ai.summary,
      details: { headline: ai.headline, strengths: ai.strengths, risks: ai.risks, next_steps: ai.next_steps, source },
    })
    .select("*")
    .single();
  if (error) {
    console.error("Report insert failed", error.code, error.message, error.details);
    return jsonError(await msg("err.reportNotSaved"), 500);
  }

  return NextResponse.json({ report: saved as Report });
}
