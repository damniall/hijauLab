import { NextResponse, type NextRequest } from "next/server";
import { msg, zodMsg } from "@/lib/server/messages";
import { generateReply } from "@/lib/ai/gemini";
import { chatSystem } from "@/lib/ai/prompts";
import { fallbackChatReply } from "@/lib/ai/fallback";
import { aiGuard, jsonError } from "@/lib/server/ai-guard";
import { chatInput } from "@/lib/validation/schemas";
import { getLang } from "@/lib/i18n/server";

export const maxDuration = 60;

/** "Tanya HijauLab" assistant. Falls back to built-in answers when the AI is busy. */
export async function POST(request: NextRequest) {
  const parsed = chatInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(await zodMsg(parsed.error), 400);

  const messages = parsed.data.messages;
  if (messages[messages.length - 1].role !== "user") return jsonError(await msg("err.lastMsg"), 400);

  const guard = await aiGuard("chat");
  if ("error" in guard) return guard.error;

  const lang = await getLang();
  try {
    const reply = await generateReply({ system: chatSystem(lang), messages });
    return NextResponse.json({ reply, offline: false });
  } catch (err) {
    console.error("AI chat failed, using built-in answer", err instanceof Error ? err.message : err);
    return NextResponse.json({ reply: fallbackChatReply(messages[messages.length - 1].content, lang), offline: true });
  }
}
