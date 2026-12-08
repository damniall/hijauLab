import "server-only";
import { generateText, Output, type LanguageModel } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import { z } from "zod";

// The ONLY file that talks to AI providers. Swap providers/models here.
// Order: Groq (fast, free open models) first when GROQ_API_KEY is set, then Gemini.
const google = createGoogleGenerativeAI({ apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY });
const groq = process.env.GROQ_API_KEY ? createGroq({ apiKey: process.env.GROQ_API_KEY }) : null;

const list = (value: string | undefined, fallback: string) =>
  (value || fallback).split(",").map((m) => m.trim()).filter(Boolean);

type ModelRef = {
  id: string;
  model: LanguageModel;
  providerOptions?: Record<string, Record<string, string | boolean>>;
  /** JSON mode without schema enforcement: the schema is spelled out in the prompt instead. */
  schemaInPrompt?: boolean;
};

/** Groq model settings: gpt-oss / qwen3 are reasoning models (strict JSON, low effort for speed); others use JSON mode. */
function groqRef(id: string): ModelRef {
  const isReasoning = id.startsWith("openai/gpt-oss") || id.includes("qwen3");
  const strictJson = isReasoning || id.startsWith("moonshotai/");
  return {
    id: `groq:${id}`,
    model: groq!(id),
    schemaInPrompt: !strictJson,
    providerOptions: {
      groq: { structuredOutputs: strictJson, ...(isReasoning ? { reasoningEffort: "low", reasoningFormat: "hidden" } : {}) },
    },
  };
}

const MODELS: ModelRef[] = [
  ...(groq ? list(process.env.GROQ_MODEL, "openai/gpt-oss-120b,openai/gpt-oss-20b").map(groqRef) : []),
  ...[
    ...list(process.env.GEMINI_MODEL, "gemini-flash-latest"),
    ...list(process.env.GEMINI_FALLBACK_MODEL, "gemini-flash-lite-latest,gemini-3.5-flash-lite,gemini-3-flash-preview"),
  ]
    .filter((id, i, all) => all.indexOf(id) === i)
    .map((id): ModelRef => ({ id: `google:${id}`, model: google(id) })),
];

// The AI routes have maxDuration = 60 s; stay inside it.
const TOTAL_BUDGET_MS = 50_000;
const HEDGE_AFTER_MS = 12_000;

/**
 * Hedged model fallback. Start the primary model; if it has not answered after
 * `hedgeAfterMs`, also start the next model, and so on. The first successful
 * answer wins and the others are cancelled. A model that fails (busy, rate
 * limited, unsupported option, bad JSON) hands over to the next one at once.
 * Free tiers are often slow or busy, so this keeps the worst case short
 * without slowing the normal case.
 */
async function withModelFallback<T>(
  call: (ref: ModelRef, signal: AbortSignal) => Promise<T>,
  { totalBudgetMs = TOTAL_BUDGET_MS, hedgeAfterMs = HEDGE_AFTER_MS } = {},
): Promise<T> {
  const models = MODELS;
  const deadline = AbortSignal.timeout(totalBudgetMs);

  return new Promise<T>((resolve, reject) => {
    const controllers: AbortController[] = [];
    let next = 0;
    let running = 0;
    let settled = false;
    let lastError: unknown;
    let hedgeTimer: ReturnType<typeof setTimeout> | undefined;

    const finish = (done: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(hedgeTimer);
      controllers.forEach((c) => c.abort()); // cancel the losers
      done();
    };

    const launch = () => {
      if (settled || next >= models.length || deadline.aborted) return;
      const index = next++;
      const ref = models[index];
      const modelId = ref.id;
      const controller = new AbortController();
      controllers.push(controller);
      running++;
      call(ref, AbortSignal.any([controller.signal, deadline])).then(
        (result) => {
          if (index > 0) console.error(`AI answered with fallback model ${modelId}`);
          finish(() => resolve(result));
        },
        (err) => {
          running--;
          if (settled) return;
          lastError = err;
          // Any failure moves on: a later model (another provider) may still answer.
          console.error(`AI model ${modelId} failed${isRetryableModelError(err) ? " (busy)" : ""}: ${err instanceof Error ? err.message.slice(0, 100) : "error"}`);
          if (next < models.length && !deadline.aborted) launch();
          else if (running === 0) finish(() => reject(lastError));
        },
      );
      // If this model is slow, start the next one in parallel.
      clearTimeout(hedgeTimer);
      hedgeTimer = setTimeout(launch, hedgeAfterMs);
    };

    deadline.addEventListener("abort", () => finish(() => reject(lastError ?? new Error("AI request timed out"))), { once: true });
    launch();
  });
}

/** Generate a JSON object that matches `schema` (validated by Zod). */
export async function generateStructured<S extends z.ZodType>(opts: {
  schema: S;
  system: string;
  prompt: string;
}): Promise<z.infer<S>> {
  const schemaText = JSON.stringify(z.toJSONSchema(opts.schema));
  return withModelFallback(async (ref, abortSignal) => {
    const { output } = await generateText({
      model: ref.model,
      system: ref.schemaInPrompt
        ? `${opts.system}

Reply with ONLY a JSON object (no markdown, no commentary) that matches this JSON Schema:
${schemaText}`
        : opts.system,
      prompt: opts.prompt,
      output: Output.object({ schema: opts.schema }),
      providerOptions: ref.providerOptions,
      maxRetries: 0,
      abortSignal,
      temperature: 0.9,
    });
    return output as z.infer<S>;
  });
}

/** Plain-text chat reply (assistant). Shorter time budget so the chat feels responsive. */
export async function generateReply(opts: {
  system: string;
  messages: { role: "user" | "assistant"; content: string }[];
}): Promise<string> {
  return withModelFallback(async (ref, abortSignal) => {
    const { text } = await generateText({
      model: ref.model,
      providerOptions: ref.providerOptions,
      system: opts.system,
      messages: opts.messages,
      maxRetries: 0,
      abortSignal,
      temperature: 0.4,
      maxOutputTokens: 600,
    });
    if (!text.trim()) throw new Error("AI returned an empty reply (unavailable)");
    return text.trim();
  }, { totalBudgetMs: 32_000, hedgeAfterMs: 7_000 }); // a chat reply should not wait long on one busy model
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
