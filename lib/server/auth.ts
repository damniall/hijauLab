import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export type SessionUser = { id: string; email?: string };

/**
 * Current user (or null), deduplicated per request.
 * getClaims() verifies the session JWT locally against the project's ES256
 * signing key (JWKS is cached), so no Auth server round trip per page. RLS in
 * the database still checks every query.
 */
export async function verifiedUser(supabase: SupabaseClient): Promise<SessionUser | null> {
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  return claims?.sub ? { id: claims.sub, email: typeof claims.email === "string" ? claims.email : undefined } : null;
}

export const getSession = cache(async () => {
  const supabase = await createClient();
  return { supabase, user: await verifiedUser(supabase) };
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
