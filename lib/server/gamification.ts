import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * G1/G2 gamification: badges, weekly challenges and leaderboards.
 * Uses the service-role client because rankings need everyone's votes, but it
 * only ever returns counts, points and short display names (never who voted
 * for what), so voter privacy is kept.
 */

/** Monday 00:00 Malaysia time (UTC+8) of the current week, as a UTC Date. */
export function weekStart(now = new Date()): Date {
  const myt = new Date(now.getTime() + 8 * 3600_000);
  const daysSinceMonday = (myt.getUTCDay() + 6) % 7;
  const mondayMyt = Date.UTC(myt.getUTCFullYear(), myt.getUTCMonth(), myt.getUTCDate() - daysSinceMonday);
  return new Date(mondayMyt - 8 * 3600_000);
}

/** "Adil Nafeez bin Mohd" -> "Adil N." (privacy: first name + initial). */
export function displayName(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Validator";
  if (parts.length === 1) return parts[0];
  // Keep numbers whole ("Validator 01"); otherwise first name + initial.
  return /^\d/.test(parts[1]) ? `${parts[0]} ${parts[1]}` : `${parts[0]} ${parts[1][0].toUpperCase()}.`;
}

export type Activity = {
  points: number;
  votes: number;
  votesWeek: number;
  surveys: number;
  surveysWeek: number;
  comments: number;
  commentsWeek: number;
  conceptsPublished: number;
  reports: number;
};

export async function getActivity(userId: string, points: number): Promise<Activity> {
  const db = createAdminClient();
  const since = weekStart().toISOString();
  const head = { count: "exact" as const, head: true };
  const [votes, votesWeek, surveys, surveysWeek, comments, commentsWeek, concepts, reports] = await Promise.all([
    db.from("votes").select("id", head).eq("user_id", userId),
    db.from("votes").select("id", head).eq("user_id", userId).gte("created_at", since),
    db.from("survey_answers").select("id, votes!inner(user_id)", head).eq("votes.user_id", userId),
    db.from("survey_answers").select("id, votes!inner(user_id)", head).eq("votes.user_id", userId).gte("created_at", since),
    db.from("comments").select("id", head).eq("user_id", userId),
    db.from("comments").select("id", head).eq("user_id", userId).gte("created_at", since),
    db.from("concepts").select("id", head).eq("owner_id", userId).eq("published", true),
    db.from("reports").select("id, concepts!inner(owner_id)", head).eq("concepts.owner_id", userId),
  ]);
  return {
    points,
    votes: votes.count ?? 0,
    votesWeek: votesWeek.count ?? 0,
    surveys: surveys.count ?? 0,
    surveysWeek: surveysWeek.count ?? 0,
    comments: comments.count ?? 0,
    commentsWeek: commentsWeek.count ?? 0,
    conceptsPublished: concepts.count ?? 0,
    reports: reports.count ?? 0,
  };
}

export type Badge = { id: string; en: string; ms: string; hintEn: string; hintMs: string; earned: (a: Activity) => boolean };

export const BADGES: Badge[] = [
  { id: "first-swipe", en: "First Swipe", ms: "Leretan Pertama", hintEn: "Vote on 1 idea", hintMs: "Undi 1 idea", earned: (a) => a.votes >= 1 },
  { id: "validator", en: "Validator", ms: "Pengesah", hintEn: "Vote on 10 ideas", hintMs: "Undi 10 idea", earned: (a) => a.votes >= 10 },
  { id: "super-validator", en: "Super Validator", ms: "Pengesah Super", hintEn: "Vote on 50 ideas", hintMs: "Undi 50 idea", earned: (a) => a.votes >= 50 },
  { id: "insight", en: "Insight Giver", ms: "Pemberi Pandangan", hintEn: "Answer 10 surveys", hintMs: "Jawab 10 tinjauan", earned: (a) => a.surveys >= 10 },
  { id: "voice", en: "Community Voice", ms: "Suara Komuniti", hintEn: "Post 1 comment", hintMs: "Hantar 1 komen", earned: (a) => a.comments >= 1 },
  { id: "founder", en: "Founder", ms: "Pengasas", hintEn: "Publish a concept card", hintMs: "Terbitkan kad konsep", earned: (a) => a.conceptsPublished >= 1 },
  { id: "data-driven", en: "Data-Driven", ms: "Berpandukan Data", hintEn: "Get a viability report", hintMs: "Dapatkan laporan daya maju", earned: (a) => a.reports >= 1 },
  { id: "champion", en: "Community Champion", ms: "Juara Komuniti", hintEn: "Reach 1,000 points", hintMs: "Capai 1,000 mata", earned: (a) => a.points >= 1000 },
];

export type Challenge = { id: string; en: string; ms: string; target: number; progress: (a: Activity) => number };

export const WEEKLY_CHALLENGES: Challenge[] = [
  { id: "swipe-10", en: "Vote on 10 ideas", ms: "Undi 10 idea", target: 10, progress: (a) => a.votesWeek },
  { id: "survey-5", en: "Answer 5 micro-surveys", ms: "Jawab 5 tinjauan mikro", target: 5, progress: (a) => a.surveysWeek },
  { id: "comment-3", en: "Leave 3 helpful comments", ms: "Tinggalkan 3 komen berguna", target: 3, progress: (a) => a.commentsWeek },
];

export type LeaderRow = { userId: string; name: string; state: string | null; points: number; votes?: number };
export type TopIdea = { id: string; title: string; votes: number; yes: number; pct: number };

/** Seeded demo accounts (scripts/seed-demo.mjs) are kept off the leaderboard. */
const DEMO_DOMAIN = "@hijaulab.test";

async function demoUserIds(db: ReturnType<typeof createAdminClient>): Promise<Set<string>> {
  const ids = new Set<string>();
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error || !data) break;
    for (const u of data.users) if (u.email?.toLowerCase().endsWith(DEMO_DOMAIN)) ids.add(u.id);
    if (data.users.length < 1000) break;
  }
  return ids;
}

export async function getLeaderboard(): Promise<{ week: LeaderRow[]; allTime: LeaderRow[]; ideas: TopIdea[] }> {
  const db = createAdminClient();
  const since = weekStart().toISOString();

  const [{ data: weekVotes }, { data: weekSurveys }, demoIds] = await Promise.all([
    db.from("votes").select("id, user_id, concept_id, would_buy").gte("created_at", since).limit(10000),
    db.from("survey_answers").select("vote_id").gte("created_at", since).limit(10000),
    demoUserIds(db),
  ]);
  let topQuery = db.from("profiles").select("id, name, state, points").gt("points", 0).order("points", { ascending: false }).limit(10);
  if (demoIds.size) topQuery = topQuery.not("id", "in", `(${[...demoIds].join(",")})`);
  const { data: top } = await topQuery;

  // Weekly points use the same rules as the database triggers: 10 per vote, 5 per survey.
  const votes = (weekVotes ?? []) as { id: string; user_id: string; concept_id: string; would_buy: boolean }[];
  const voteOwner = new Map(votes.map((v) => [v.id, v.user_id]));
  const weekly = new Map<string, { points: number; votes: number }>();
  for (const v of votes) {
    if (demoIds.has(v.user_id)) continue;
    const row = weekly.get(v.user_id) ?? { points: 0, votes: 0 };
    row.points += 10;
    row.votes += 1;
    weekly.set(v.user_id, row);
  }
  for (const s of (weekSurveys ?? []) as { vote_id: string }[]) {
    const owner = voteOwner.get(s.vote_id);
    const row = owner ? weekly.get(owner) : undefined;
    if (row) row.points += 5;
  }
  const weekTop = [...weekly.entries()].sort((a, b) => b[1].points - a[1].points).slice(0, 10);
  const { data: weekProfiles } = weekTop.length
    ? await db.from("profiles").select("id, name, state").in("id", weekTop.map(([id]) => id))
    : { data: [] };
  const profileById = new Map(((weekProfiles ?? []) as { id: string; name: string | null; state: string | null }[]).map((p) => [p.id, p]));
  const week: LeaderRow[] = weekTop.map(([id, r]) => ({
    userId: id,
    name: displayName(profileById.get(id)?.name),
    state: profileById.get(id)?.state ?? null,
    points: r.points,
    votes: r.votes,
  }));

  const allTime: LeaderRow[] = ((top ?? []) as { id: string; name: string | null; state: string | null; points: number }[]).map((p) => ({
    userId: p.id,
    name: displayName(p.name),
    state: p.state,
    points: p.points,
  }));

  // Top-rated ideas this week: most "would buy" votes (at least 3 votes), public cards only.
  const perConcept = new Map<string, { votes: number; yes: number }>();
  for (const v of votes) {
    const c = perConcept.get(v.concept_id) ?? { votes: 0, yes: 0 };
    c.votes += 1;
    if (v.would_buy) c.yes += 1;
    perConcept.set(v.concept_id, c);
  }
  const candidates = [...perConcept.entries()].filter(([, c]) => c.votes >= 3);
  const { data: conceptRows } = candidates.length
    ? await db.from("concepts").select("id, title").in("id", candidates.map(([id]) => id)).eq("published", true).eq("hidden", false)
    : { data: [] };
  const titles = new Map(((conceptRows ?? []) as { id: string; title: string }[]).map((c) => [c.id, c.title]));
  const ideas: TopIdea[] = candidates
    .filter(([id]) => titles.has(id))
    .map(([id, c]) => ({ id, title: titles.get(id)!, votes: c.votes, yes: c.yes, pct: Math.round((100 * c.yes) / c.votes) }))
    .sort((a, b) => b.yes - a.yes || b.pct - a.pct)
    .slice(0, 5);

  return { week, allTime, ideas };
}
