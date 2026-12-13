"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { notifyNewIdea } from "@/lib/server/push";
import { msg, zodMsg } from "@/lib/server/messages";
import { verifiedUser } from "@/lib/server/auth";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { conceptSchema } from "@/lib/validation/schemas";

const STORAGE_PREFIX = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/concept-images/`;

export async function saveConcept(
  id: string | null,
  input: z.input<typeof conceptSchema>,
): Promise<{ error?: string; id?: string }> {
  const supabase = await createClient();
  const auth = { user: await verifiedUser(supabase) };
  if (!auth.user) redirect("/login");

  const parsed = conceptSchema.safeParse(input);
  if (!parsed.success) return { error: await zodMsg(parsed.error) };
  const values = parsed.data;
  // Only accept images uploaded to our own bucket, in the user's folder.
  if (values.image_url && !values.image_url.startsWith(`${STORAGE_PREFIX}${auth.user.id}/`)) {
    return { error: await msg("err.invalidImage") };
  }

  if (id) {
    if (!z.uuid().safeParse(id).success) return { error: await msg("err.invalid") };
    const { idea_id: _ignored, ...update } = values;
    void _ignored;
    const { error } = await supabase.from("concepts").update(update).eq("id", id).eq("owner_id", auth.user.id);
    if (error) return { error: await msg("err.saveConcept") };
    // The stored translation no longer matches the edited text. Ignored before migration 0004.
    await supabase.from("concepts").update({ translations: {} }).eq("id", id).eq("owner_id", auth.user.id);
    revalidatePath(`/concepts/${id}`);
    revalidatePath("/generate");
    return { id };
  }

  const { data, error } = await supabase
    .from("concepts")
    .insert({ ...values, owner_id: auth.user.id })
    .select("id")
    .single();
  if (error || !data) return { error: await msg("err.saveConcept") };
  revalidatePath("/generate");
  return { id: (data as { id: string }).id };
}

export async function setPublished(id: string, published: boolean): Promise<{ error?: string }> {
  if (!z.uuid().safeParse(id).success) return { error: await msg("err.invalid") };
  const supabase = await createClient();
  const auth = { user: await verifiedUser(supabase) };
  if (!auth.user) redirect("/login");
  const { data: before } = await supabase.from("concepts").select("published").eq("id", id).eq("owner_id", auth.user.id).maybeSingle();
  const { error } = await supabase.from("concepts").update({ published }).eq("id", id).eq("owner_id", auth.user.id);
  if (error) return { error: await msg("err.updateConcept") };
  // Push "new idea" only when a card goes public, after the response is sent.
  if (published && before && !(before as { published: boolean }).published) after(() => notifyNewIdea(id));
  revalidatePath(`/concepts/${id}`);
  revalidatePath("/generate");
  return {};
}
