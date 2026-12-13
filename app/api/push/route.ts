import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/server/auth";
import { msg } from "@/lib/server/messages";
import { createAdminClient } from "@/lib/supabase/admin";
import { pushConfigured } from "@/lib/server/push";

const subSchema = z.object({
  endpoint: z.url().max(1000).startsWith("https://"),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
  lang: z.enum(["en", "ms"]).default("en"),
});
const endpointSchema = z.object({ endpoint: z.string().max(1000) });

/** Save this browser's push subscription for the signed-in user (or move it to them). */
export async function POST(request: NextRequest) {
  const { user } = await getSession();
  if (!user) return NextResponse.json({ error: await msg("err.notSignedIn") }, { status: 401 });
  if (!pushConfigured()) return NextResponse.json({ error: await msg("err.pushOff") }, { status: 503 });
  const parsed = subSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: await msg("err.invalid") }, { status: 400 });
  const { endpoint, keys, lang } = parsed.data;
  // Service role so a browser that someone else used before moves to this
  // user. Only this row, only after the session check above.
  const admin = createAdminClient();
  const { error } = await admin
    .from("push_subscriptions")
    .upsert({ endpoint, p256dh: keys.p256dh, auth: keys.auth, lang, user_id: user.id }, { onConflict: "endpoint" });
  if (error) {
    console.error("push subscribe", error.message);
    return NextResponse.json({ error: await msg("err.pushSave") }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

/** Remove this browser's subscription (own rows only, through RLS). */
export async function DELETE(request: NextRequest) {
  const { supabase, user } = await getSession();
  if (!user) return NextResponse.json({ error: await msg("err.notSignedIn") }, { status: 401 });
  const parsed = endpointSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: await msg("err.invalid") }, { status: 400 });
  await supabase.from("push_subscriptions").delete().eq("endpoint", parsed.data.endpoint).eq("user_id", user.id);
  return NextResponse.json({ ok: true });
}
