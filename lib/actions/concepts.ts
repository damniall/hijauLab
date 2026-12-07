"use server";

import { revalidatePath } from "next/cache";
import { verifiedUser } from "@/lib/server/auth";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { conceptSchema, firstError } from "@/lib/validation/schemas";

const STORAGE_PREFIX = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/concept-images/`;

export async function saveConcept(
  id: string | null,
  input: z.input<typeof conceptSchema>,
): Promise<{ error?: string; id?: string }> {
  const supabase = await createClient();
  const auth = { user: await verifiedUser(supabase) };
  if (!auth.user) redirect("/login");

  const parsed = conceptSchema.safeParse(input);
  if (!parsed.success) return { error: firstError(parsed.error) };
  const values = parsed.data;
  // Only accept images uploaded to our own bucket, in the user's folder.
  if (values.image_url && !values.image_url.startsWith(`${STORAGE_PREFIX}${auth.user.id}/`)) {
    return { error: "Invalid image." };
  }

  if (id) {
    if (!z.uuid().safeParse(id).success) return { error: "Invalid concept." };
    const { idea_id: _ignored, ...update } = values;
    void _ignored;
    const { error } = await supabase.from("concepts").update(update).eq("id", id).eq("owner_id", auth.user.id);
    if (error) return { error: "Could not save the concept card." };
    revalidatePath(`/concepts/${id}`);
    revalidatePath("/dashboard");
    return { id };
  }

  const { data, error } = await supabase
    .from("concepts")
    .insert({ ...values, owner_id: auth.user.id })
    .select("id")
    .single();
  if (error || !data) return { error: "Could not save the concept card." };
  revalidatePath("/dashboard");
  return { id: (data as { id: string }).id };
}

export async function setPublished(id: string, published: boolean): Promise<{ error?: string }> {
  if (!z.uuid().safeParse(id).success) return { error: "Invalid concept." };
  const supabase = await createClient();
  const auth = { user: await verifiedUser(supabase) };
  if (!auth.user) redirect("/login");
  const { error } = await supabase.from("concepts").update({ published }).eq("id", id).eq("owner_id", auth.user.id);
  if (error) return { error: "Could not update the concept." };
  revalidatePath(`/concepts/${id}`);
  revalidatePath("/dashboard");
  return {};
}
