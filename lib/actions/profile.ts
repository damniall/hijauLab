"use server";

import { redirect } from "next/navigation";
import { msg, zodMsg } from "@/lib/server/messages";
import { verifiedUser } from "@/lib/server/auth";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { onboardingSchema } from "@/lib/validation/schemas";

export type FormState = { error?: string; ok?: boolean };

export async function saveProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const supabase = await createClient();
  const auth = { user: await verifiedUser(supabase) };
  if (!auth.user) redirect("/login");

  const parsed = onboardingSchema.safeParse({
    name: formData.get("name") ?? "",
    role: formData.get("role"),
    state: formData.get("state"),
    interests: formData.getAll("interests").map(String),
    skills: formData.get("skills") ?? "",
  });
  if (!parsed.success) return { error: await zodMsg(parsed.error) };

  const { error } = await supabase
    .from("profiles")
    .update({ ...parsed.data, onboarded: true })
    .eq("id", auth.user.id);
  if (error) return { error: await msg("err.saveProfile") };

  revalidatePath("/", "layout");
  if (formData.get("from") === "onboarding") {
    redirect(parsed.data.role === "validator" ? "/validate" : "/dashboard");
  }
  return { ok: true };
}
