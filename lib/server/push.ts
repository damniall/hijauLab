import "server-only";
import { sendNotification, setVapidDetails } from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";
import { localizeConcept } from "@/lib/concept-lang";
import { dictionaries, type Lang } from "@/lib/i18n/dictionaries";
import type { Concept } from "@/lib/types";

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY;

/** Push is optional: with no VAPID keys the app works and sends nothing. */
export function pushConfigured() {
  return Boolean(PUBLIC_KEY && PRIVATE_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

let vapidSet = false;
function ensureVapid() {
  if (vapidSet) return;
  setVapidDetails(process.env.VAPID_SUBJECT || "mailto:hijaul4b@gmail.com", PUBLIC_KEY!, PRIVATE_KEY!);
  vapidSet = true;
}

type Sub = { id: string; endpoint: string; p256dh: string; auth: string; lang: string };

/**
 * Tells everyone who turned notifications on (except the owner) that a card
 * was just published. The message is the card title in each reader's
 * language and opens /validate/[id]. Expired subscriptions are removed.
 * Never throws: a failed push must not break publishing.
 */
export async function notifyNewIdea(conceptId: string) {
  if (!pushConfigured()) return;
  try {
    ensureVapid();
    const admin = createAdminClient();
    const { data: concept } = await admin.from("concepts").select("*").eq("id", conceptId).maybeSingle();
    const c = concept as Concept | null;
    if (!c || !c.published || c.hidden) return;

    const { data } = await admin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth, lang")
      .neq("user_id", c.owner_id)
      .limit(2000);
    const subs = (data ?? []) as Sub[];
    if (!subs.length) return;

    const gone: string[] = [];
    await Promise.allSettled(
      subs.map(async (s) => {
        const lang: Lang = s.lang === "ms" ? "ms" : "en";
        const t = dictionaries[lang];
        const payload = JSON.stringify({
          title: t["push.newIdeaTitle"],
          body: `${localizeConcept(c, lang).title}. ${t["push.newIdeaBody"]}`,
          url: `/validate/${c.id}`,
          tag: `idea-${c.id}`,
        });
        try {
          await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 * 60 * 24, urgency: "normal" });
        } catch (err) {
          const code = (err as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) gone.push(s.id);
          else console.error("push failed", code ?? err);
        }
      }),
    );
    if (gone.length) await admin.from("push_subscriptions").delete().in("id", gone);
  } catch (err) {
    console.error("notifyNewIdea", err);
  }
}
