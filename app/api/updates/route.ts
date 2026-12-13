import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/server/auth";
import { UPDATES_SEEN_COOKIE, countUpdates, seenSince } from "@/lib/updates";

/** Unread count for the header bell. Signed out: 0. */
export async function GET(request: NextRequest) {
  const { supabase, user } = await getSession();
  if (!user) return NextResponse.json({ count: 0 });
  const since = seenSince(request.cookies.get(UPDATES_SEEN_COOKIE)?.value);
  const count = await countUpdates(supabase, user.id, since);
  return NextResponse.json({ count }, { headers: { "Cache-Control": "private, no-store" } });
}
