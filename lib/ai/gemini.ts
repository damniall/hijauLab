import "server-only";
import { generateText, Output } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { z } from "zod";

// The ONLY file that talks to the AI provider. Swap provider/model here.
const google = createGoogleGenerativeAI({ apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY });

function model() {
  return google(process.env.GEMINI_MODEL || "gemini-flash-latest");
}

/** Generate a JSON object that matches `schema` (validated by Zod). */
export async function generateStructured<S extends z.ZodType>(opts: {
  schema: S;
  system: string;
  prompt: string;
}): Promise<z.infer<S>> {
  const { output } = await generateText({
    model: model(),
    system: opts.system,
    prompt: opts.prompt,
    output: Output.object({ schema: opts.schema }),
    maxRetries: 1,
    temperature: 0.9,
  });
  return output as z.infer<S>;
}

/** True when the provider rejected us for quota / rate limits. */
export function isQuotaError(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const e = err as { statusCode?: number; message?: string; lastError?: unknown; cause?: unknown };
  if (e.statusCode === 429) return true;
  const msg = (e.message ?? "").toLowerCase();
  if (msg.includes("quota") || msg.includes("resource_exhausted") || msg.includes("rate limit") || msg.includes("too many requests")) {
    return true;
  }
  return isQuotaError(e.lastError) || isQuotaError(e.cause);
}
