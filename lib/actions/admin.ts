"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/** Re-check admin on every action; only then use the service-role client. */
async function adminClient() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Not signed in");
  const { data: p } = await supabase.from("profiles").select("is_admin").eq("id", data.user.id).single();
  if (!(p as { is_admin: boolean } | null)?.is_admin) throw new Error("Not an admin");
  return createAdminClient();
}

const id = z.uuid();

export async function setConceptFlag(conceptId: string, flag: "hidden" | "featured", value: boolean) {
  if (!id.safeParse(conceptId).success || !["hidden", "featured"].includes(flag)) return;
  const admin = await adminClient();
  await admin.from("concepts").update({ [flag]: value }).eq("id", conceptId);
  revalidatePath("/admin");
  revalidatePath("/");
}

export async function setCommentHidden(commentId: string, hidden: boolean) {
  if (!id.safeParse(commentId).success) return;
  const admin = await adminClient();
  await admin.from("comments").update({ hidden }).eq("id", commentId);
  revalidatePath("/admin");
}

const streamSchema = z.object({
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,40}$/, "Slug: lowercase letters, numbers, dashes"),
  name_en: z.string().trim().min(1).max(60),
  name_ms: z.string().trim().min(1).max(60),
  icon: z.string().trim().min(1).max(8),
});

export async function addStream(_prev: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const parsed = streamSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const admin = await adminClient();
  const { error } = await admin.from("waste_streams").insert(parsed.data);
  if (error) return { error: error.code === "23505" ? "That slug already exists." : "Could not add stream." };
  revalidatePath("/admin");
  return {};
}

export async function setStreamActive(streamId: number, active: boolean) {
  if (!Number.isInteger(streamId)) return;
  const admin = await adminClient();
  await admin.from("waste_streams").update({ active }).eq("id", streamId);
  revalidatePath("/admin");
}
