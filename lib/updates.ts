import type { SupabaseClient } from "@supabase/supabase-js";

/** Cookie holding the last time this browser opened the "What's new" page (ISO date). */
export const UPDATES_SEEN_COOKIE = "hl_updates_seen";
/** Window event fired when /updates is opened, so the bell clears at once. */
export const UPDATES_SEEN_EVENT = "hijaulab:updates-seen";

/** With no cookie yet, count the last week as new. */
export function seenSince(cookieValue: string | undefined): Date {
  const d = cookieValue ? new Date(cookieValue) : null;
  return d && !Number.isNaN(d.getTime()) ? d : new Date(Date.now() - 7 * 24 * 3600 * 1000);
}

export type PublishedRow = { id: string; owner_id: string; created_at: string; published_at?: string | null };

/** When a card went public: published_at (migration 0006), else created_at. */
export function publishedWhen(c: { created_at: string; published_at?: string | null }): string {
  return c.published_at ?? c.created_at;
}

/**
 * Recent public cards by other people, newest publish first. Works before
 * migration 0006 (no published_at column) by falling back to created_at.
 */
export async function recentPublished(supabase: SupabaseClient, userId: string, limit = 200): Promise<PublishedRow[]> {
  let res = await supabase
    .from("concepts")
    .select("id, owner_id, created_at, published_at")
    .eq("published", true)
    .eq("hidden", false)
    .neq("owner_id", userId)
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(limit);
  if (res.error) {
    res = (await supabase
      .from("concepts")
      .select("id, owner_id, created_at")
      .eq("published", true)
      .eq("hidden", false)
      .neq("owner_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit)) as typeof res;
  }
  const rows = (res.data ?? []) as PublishedRow[];
  return rows.sort((a, b) => publishedWhen(b).localeCompare(publishedWhen(a)));
}

/** How many cards by others went public after `since`. */
export async function countNewIdeas(supabase: SupabaseClient, userId: string, since: Date): Promise<number> {
  const rows = await recentPublished(supabase, userId);
  return rows.filter((r) => new Date(publishedWhen(r)) > since).length;
}

/** Comments by other people on this user's cards, newest first. */
export async function commentsOnMyCards(supabase: SupabaseClient, userId: string, limit = 30) {
  const { data: mine } = await supabase.from("concepts").select("id").eq("owner_id", userId);
  const ids = ((mine ?? []) as { id: string }[]).map((c) => c.id);
  if (!ids.length) return [];
  const { data } = await supabase
    .from("comments")
    .select("id, concept_id, body, created_at")
    .in("concept_id", ids)
    .neq("user_id", userId)
    .eq("hidden", false)
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []) as { id: string; concept_id: string; body: string; created_at: string }[];
}

/** Badge number: new cards by others plus new comments on your cards since `since`. */
export async function countUpdates(supabase: SupabaseClient, userId: string, since: Date): Promise<number> {
  const [ideas, comments] = await Promise.all([countNewIdeas(supabase, userId, since), commentsOnMyCards(supabase, userId)]);
  return ideas + comments.filter((c) => new Date(c.created_at) > since).length;
}
