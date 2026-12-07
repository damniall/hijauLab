import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

/** Current user (or null), deduplicated per request. */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
});

export const getProfile = cache(async (): Promise<Profile | null> => {
  const { supabase, user } = await getSession();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  return (data as Profile | null) ?? null;
});

/** Signed-in user who finished onboarding, or redirect. */
export async function requireProfile(next = "/dashboard") {
  const { supabase, user } = await getSession();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  const profile = await getProfile();
  if (!profile || !profile.onboarded) redirect("/onboarding");
  return { supabase, user, profile };
}

export async function requireAdmin() {
  const ctx = await requireProfile("/admin");
  if (!ctx.profile.is_admin) redirect("/dashboard");
  return ctx;
}
