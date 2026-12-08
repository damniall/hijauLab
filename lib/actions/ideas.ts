"use server";

import { revalidatePath } from "next/cache";
import { msg, zodMsg } from "@/lib/server/messages";
import { verifiedUser } from "@/lib/server/auth";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { ideaSchema } from "@/lib/validation/schemas";
import type { Idea, IdeaStatus } from "@/lib/types";

async function ctx() {
  const supabase = await createClient();
  const user = await verifiedUser(supabase);
  if (!user) redirect("/login?next=/ideas");
  return { supabase, userId: user.id };
}

function done() {
  revalidatePath("/ideas");
  revalidatePath("/dashboard");
}

export async function createIdea(input: z.input<typeof ideaSchema>): Promise<{ error?: string }> {
  const parsed = ideaSchema.safeParse(input);
  if (!parsed.success) return { error: await zodMsg(parsed.error) };
  const { supabase, userId } = await ctx();
  const { error } = await supabase.from("ideas").insert({ ...parsed.data, owner_id: userId, source: "manual" });
  if (error) return { error: await msg("err.saveIdea") };
  done();
  return {};
}

export async function updateIdea(id: string, input: z.input<typeof ideaSchema>): Promise<{ error?: string }> {
  const parsed = ideaSchema.safeParse(input);
  if (!parsed.success || !z.uuid().safeParse(id).success) return { error: await msg("err.invalid") };
  const { supabase } = await ctx();
  const { error } = await supabase.from("ideas").update(parsed.data).eq("id", id);
  if (error) return { error: await msg("err.saveIdea") };
  done();
  return {};
}

export async function setIdeaStatus(id: string, status: IdeaStatus): Promise<{ error?: string }> {
  if (!z.uuid().safeParse(id).success || !["saved", "shortlisted", "archived"].includes(status)) {
    return { error: await msg("err.invalid") };
  }
  const { supabase, userId } = await ctx();
  let rank = 0;
  if (status === "shortlisted") {
    // Put newly shortlisted ideas at the bottom of the ranking.
    const { data } = await supabase
      .from("ideas")
      .select("rank")
      .eq("owner_id", userId)
      .eq("status", "shortlisted")
      .order("rank", { ascending: false })
      .limit(1);
    rank = ((data?.[0] as { rank: number } | undefined)?.rank ?? 0) + 1;
  }
  const { error } = await supabase.from("ideas").update({ status, rank }).eq("id", id);
  if (error) return { error: await msg("err.updateIdea") };
  done();
  return {};
}

/** Move a shortlisted idea up or down one place (C2 ranking). */
export async function moveIdea(id: string, direction: "up" | "down"): Promise<{ error?: string }> {
  const { supabase, userId } = await ctx();
  const { data } = await supabase
    .from("ideas")
    .select("id, rank")
    .eq("owner_id", userId)
    .eq("status", "shortlisted")
    .order("rank", { ascending: true })
    .order("created_at", { ascending: true });
  const list = (data ?? []) as Pick<Idea, "id" | "rank">[];
  const i = list.findIndex((x) => x.id === id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= list.length) return {};
  [list[i], list[j]] = [list[j], list[i]];
  // Rewrite ranks 1..n so ties never get stuck.
  await Promise.all(list.map((item, idx) => supabase.from("ideas").update({ rank: idx + 1 }).eq("id", item.id)));
  done();
  return {};
}
