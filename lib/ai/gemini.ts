import "server-only";
import { generateText, Output } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { z } from "zod";

// The ONLY file that talks to the AI provider. Swap provider/model here.
const google = createGoogleGenerativeAI({ apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY });

const PRIMARY_MODEL = process.env.GEMINI_MODEL || "gemini-flash-latest";
// Comma-separated, tried in order when the model before it is overloaded or rate limited.
const FALLBACK_MODELS = (process.env.GEMINI_FALLBACK_MODEL || "gemini-flash-lite-latest,gemini-3.5-flash-lite,gemini-3-flash-preview")
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);

// The AI routes have maxDuration = 60 s; stay inside it.
const TOTAL_BUDGET_MS = 50_000;
const PER_MODEL_TIMEOUT_MS = 25_000;

/** Generate a JSON object that matches `schema` (validated by Zod). */
export async function generateStructured<S extends z.ZodType>(opts: {
  schema: S;
  system: string;
  prompt: string;
}): Promise<z.infer<S>> {
  const models = [...new Set([PRIMARY_MODEL, ...FALLBACK_MODELS])];
  const started = Date.now();
  let lastError: unknown;

  for (const [i, modelId] of models.entries()) {
    const remaining = TOTAL_BUDGET_MS - (Date.now() - started);
    if (remaining < 5_000) break;
    try {
      const { output } = await generateText({
        model: google(modelId),
        system: opts.system,
        prompt: opts.prompt,
        output: Output.object({ schema: opts.schema }),
        // Free-tier models are often briefly overloaded (503) or rate limited (429).
        // Moving to the next model is faster than retrying the same busy one.
        maxRetries: 0,
        abortSignal: AbortSignal.timeout(Math.min(PER_MODEL_TIMEOUT_MS, remaining)),
        temperature: 0.9,
      });
      if (i > 0) console.error(`AI answered with fallback model ${modelId}`);
      return output as z.infer<S>;
    } catch (err) {
      lastError = err;
      if (!isRetryableModelError(err)) throw err;
      console.error(`AI model ${modelId} unavailable (${err instanceof Error ? err.message.slice(0, 80) : "error"}), trying next`);
    }
  }
  throw lastError;
}

/** Overloaded, rate-limited or retired model: worth trying the fallback model. */
function isRetryableModelError(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const e = err as { name?: string; statusCode?: number; message?: string; lastError?: unknown; cause?: unknown; errors?: unknown[] };
  if (e.name === "TimeoutError" || e.name === "AbortError") return true;
  if (e.statusCode === 429 || e.statusCode === 503 || e.statusCode === 500 || e.statusCode === 404) return true;
  const msg = (e.message ?? "").toLowerCase();
  if (isQuotaError(err) || msg.includes("high demand") || msg.includes("overloaded") || msg.includes("unavailable") || msg.includes("no longer available")) {
    return true;
  }
  return (
    isRetryableModelError(e.lastError) ||
    isRetryableModelError(e.cause) ||
    (Array.isArray(e.errors) && e.errors.some(isRetryableModelError))
  );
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
