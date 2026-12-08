import "server-only";
import type { z } from "zod";
import { getT } from "@/lib/i18n/server";
import { format, type DictKey } from "@/lib/i18n/dictionaries";
import { firstError } from "@/lib/validation/schemas";

/** A user-facing message in the visitor's chosen language (server actions and API routes). */
export async function msg(key: DictKey, vars?: Record<string, string | number>) {
  const { t } = await getT();
  return vars ? format(t(key), vars) : t(key);
}

/** First validation problem of a Zod error, in the visitor's language. */
export async function zodMsg(error: z.ZodError) {
  const { t } = await getT();
  return firstError(error, t);
}
