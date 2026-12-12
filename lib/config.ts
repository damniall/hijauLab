/** Votes needed before the viability report unlocks (F3). */
export const MIN_VOTES = (() => {
  const fromEnv = Number(process.env.MIN_VOTES);
  if (Number.isFinite(fromEnv) && fromEnv > 0) return fromEnv;
  return process.env.NODE_ENV === "production" ? 30 : 5;
})();

/** AI calls allowed per user, per kind, per hour. */
export const AI_LIMIT_PER_HOUR = 10;
/** Assistant chat messages allowed per user per hour (cheaper, shorter calls). */
export const CHAT_LIMIT_PER_HOUR = 30;

/** Public address for share links, QR codes and link previews. On Vercel it falls back
 *  to the production domain when NEXT_PUBLIC_SITE_URL is not set. */
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const MALAYSIAN_STATES = [
  "Johor", "Kedah", "Kelantan", "Melaka", "Negeri Sembilan", "Pahang", "Perak",
  "Perlis", "Pulau Pinang", "Sabah", "Sarawak", "Selangor", "Terengganu",
  "W.P. Kuala Lumpur", "W.P. Labuan", "W.P. Putrajaya",
] as const;

export const INTEREST_OPTIONS = [
  "Food & beverage", "Fashion", "Crafts", "Tech", "Agriculture", "Energy",
  "Education", "Beauty", "Home & living", "Services",
] as const;

export const FREQUENCIES = ["once", "monthly", "weekly", "daily"] as const;
export type Frequency = (typeof FREQUENCIES)[number];

export const SCAMPER = [
  "substitute", "combine", "adapt", "modify", "put_to_other_use", "eliminate", "reverse",
] as const;
export type ScamperTechnique = (typeof SCAMPER)[number];
