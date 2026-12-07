"use server";

import { revalidatePath } from "next/cache";
import { verifiedUser } from "@/lib/server/auth";
import { createClient } from "@/lib/supabase/server";
import { commentSchema, firstError, surveySchema, voteSchema } from "@/lib/validation/schemas";
import { z } from "zod";

async function userCtx() {
  const supabase = await createClient();
  return { supabase, user: await verifiedUser(supabase) };
}

export async function castVote(input: z.input<typeof voteSchema>): Promise<{ error?: string; voteId?: string }> {
  const parsed = voteSchema.safeParse(input);
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { supabase, user } = await userCtx();
  if (!user) return { error: "Please log in to vote." };

  const { data, error } = await supabase
    .from("votes")
    .insert({ concept_id: parsed.data.conceptId, user_id: user.id, would_buy: parsed.data.wouldBuy })
    .select("id")
    .single();
  if (error) {
    // 23505 = unique violation: one vote per user per card.
    if (error.code === "23505") return { error: "You already voted on this card." };
    return { error: "Could not save your vote." };
  }
  return { voteId: (data as { id: string }).id };
}

export async function submitSurvey(input: z.input<typeof surveySchema>): Promise<{ error?: string }> {
  const parsed = surveySchema.safeParse(input);
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { supabase, user } = await userCtx();
  if (!user) return { error: "Please log in." };
  const s = parsed.data;

  const { error } = await supabase.from("survey_answers").insert({
    vote_id: s.voteId,
    price_willing: s.price_willing,
    frequency: s.frequency,
    reason: s.reason || null,
  });
  if (error && error.code !== "23505") return { error: "Could not save your answers." };

  if (s.email) {
    const { error: intErr } = await supabase
      .from("interests")
      .insert({ concept_id: s.conceptId, user_id: user.id, email: s.email });
    if (intErr && intErr.code !== "23505") return { error: "Answers saved, but we could not register your email." };
  }
  revalidatePath("/profile");
  return {};
}

export async function addComment(input: z.input<typeof commentSchema>): Promise<{ error?: string }> {
  const parsed = commentSchema.safeParse(input);
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { supabase, user } = await userCtx();
  if (!user) return { error: "Please log in to comment." };
  const { error } = await supabase
    .from("comments")
    .insert({ concept_id: parsed.data.conceptId, user_id: user.id, body: parsed.data.body });
  if (error) return { error: "Could not post your comment." };
  revalidatePath(`/validate/${parsed.data.conceptId}`);
  return {};
}
