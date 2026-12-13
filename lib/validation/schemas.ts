import type { DictKey } from "@/lib/i18n/dictionaries";
import { z } from "zod";
import { FREQUENCIES, MALAYSIAN_STATES, SCAMPER } from "@/lib/config";

const text = (max: number) => z.string().trim().max(max);

// ---------- Forms ----------

export const onboardingSchema = z.object({
  name: text(80).min(1, "err.name"),
  role: z.enum(["founder", "validator", "both"]),
  state: z.enum(MALAYSIAN_STATES),
  interests: z.array(text(40)).max(10),
  skills: text(300),
});

export const ideaSchema = z.object({
  title: text(120).min(1, "err.title"),
  concept: text(1500),
  customer: text(500),
  revenue_model: text(500),
  impact: text(500),
});

export const conceptSchema = z
  .object({
    idea_id: z.uuid().nullable(),
    stream_id: z.coerce.number().int().positive().nullable(),
    title: text(120).min(1, "err.title"),
    problem: text(800).min(1, "err.problem"),
    solution: text(800).min(1, "err.solution"),
    price_min: z.coerce.number().min(0).max(1_000_000),
    price_max: z.coerce.number().min(0).max(1_000_000),
    impact: text(500),
    image_url: z.url().max(500).nullable(),
    canvas: z.object({
      inputs: text(300),
      waste_reused: text(300),
      customers: text(300),
      revenue: text(300),
      cost: text(300),
    }),
    published: z.boolean(),
  })
  .refine((c) => c.price_max >= c.price_min, { message: "err.priceRange", path: ["price_max"] });

export const voteSchema = z.object({
  conceptId: z.uuid(),
  wouldBuy: z.boolean(),
});

export const surveySchema = z.object({
  voteId: z.uuid(),
  conceptId: z.uuid(),
  price_willing: z.number().min(0).max(1_000_000).nullable(),
  frequency: z.enum(FREQUENCIES).nullable(),
  reason: text(500),
  email: z.union([z.literal(""), z.email().max(200)]),
});

export const commentSchema = z.object({
  conceptId: z.uuid(),
  body: text(500).min(1),
});

// ---------- AI route inputs ----------

export const generateInput = z.object({
  streamId: z.number().int().positive(),
  budget: text(60).min(1),
  location: text(80).min(1),
  skills: text(200),
  customer: text(200),
});

export const remixInput = z.object({
  ideaId: z.uuid(),
  technique: z.enum(SCAMPER),
});

export const translateInput = z.object({
  ideaId: z.uuid(),
  to: z.enum(["en", "ms"]),
});

export const translateConceptInput = z.object({
  conceptId: z.uuid(),
  to: z.enum(["en", "ms"]),
});

export const reportInput = z.object({
  conceptId: z.uuid(),
});

export const chatInput = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(1500) }))
    .min(1)
    .max(12),
});

// ---------- AI outputs (structured output schemas) ----------

export const aiIdea = z.object({
  title: z.string().describe("Short catchy business name, max 8 words"),
  concept: z.string().describe("2-3 sentences: what the business does and how it reuses the waste"),
  customer: z.string().describe("Specific target customer in Malaysia"),
  revenue_model: z.string().describe("How it makes money, with indicative prices in RM"),
  impact: z.string().describe("Environmental and social impact, concrete where possible"),
});

export const aiConceptText = z.object({
  title: z.string(),
  problem: z.string(),
  solution: z.string(),
  impact: z.string(),
  canvas: z.object({
    inputs: z.string(),
    waste_reused: z.string(),
    customers: z.string(),
    revenue: z.string(),
    cost: z.string(),
  }),
});

export const aiIdeas = z.object({
  ideas: z.array(aiIdea).min(3).max(6),
});

export const aiReport = z.object({
  verdict: z.enum(["go", "pivot", "stop"]),
  headline: z.string().describe("One sentence verdict summary"),
  summary: z.string().describe("Short paragraph explaining the verdict using the numbers provided"),
  strengths: z.array(z.string()).min(1).max(4),
  risks: z.array(z.string()).min(1).max(4),
  next_steps: z.array(z.string()).min(2).max(5),
});
export type AiReport = z.infer<typeof aiReport>;

/**
 * First validation problem as user-facing text. Custom messages are dictionary
 * keys ("err.*"); Zod's built-in English messages map to generic keys.
 */
export function firstError(error: z.ZodError, t?: (key: DictKey) => string): string {
  const tr = (key: DictKey) => (t ? t(key) : key);
  const issue = error.issues[0];
  if (!issue) return tr("err.invalid");
  if (issue.message.startsWith("err.")) return tr(issue.message as DictKey);
  if (issue.code === "too_small") return tr("err.required");
  if (issue.code === "too_big") return tr("err.tooLong");
  return tr("err.invalid");
}
