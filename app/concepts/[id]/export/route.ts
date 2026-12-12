import type { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSession } from "@/lib/server/auth";
import { dictionaries } from "@/lib/i18n/dictionaries";
import { getLang } from "@/lib/i18n/server";

type Row = {
  would_buy: boolean;
  created_at: string;
  survey_answers: { price_willing: number | null; frequency: string | null; reason: string | null } | { price_willing: number | null; frequency: string | null; reason: string | null }[] | null;
};

/** One CSV cell: quoted, and text that starts like a formula is defused for Excel. */
function cell(v: string | number | null | undefined) {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

/**
 * Anonymous results for the concept's owner: one row per vote with the survey
 * answers. No user ids, names or states, so nobody can tell who voted for what.
 * Votes are only readable by their voter under RLS, so after the ownership check
 * the rows are read with the service-role client.
 */
export async function GET(_req: NextRequest, ctx: RouteContext<"/concepts/[id]/export">) {
  const { id } = await ctx.params;
  const { supabase, user } = await getSession();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { data: concept } = await supabase.from("concepts").select("title, owner_id").eq("id", id).maybeSingle();
  const c = concept as { title: string; owner_id: string } | null;
  if (!c || c.owner_id !== user.id) return new Response("Not found", { status: 404 });

  const { data, error } = await createAdminClient()
    .from("votes")
    .select("would_buy, created_at, survey_answers(price_willing, frequency, reason)")
    .eq("concept_id", id)
    .order("created_at", { ascending: true });
  if (error) {
    console.error("export votes", error.message);
    return new Response("Error", { status: 500 });
  }

  const lang = await getLang();
  const t = dictionaries[lang];
  const freq = (f: string | null) => (f && (t as Record<string, string>)[`val.freq.${f}`]) || f || "";
  const lines = [[t["export.colDate"], t["export.colVote"], t["export.colPrice"], t["export.colFreq"], t["export.colReason"]].map(cell).join(",")];
  for (const r of (data ?? []) as Row[]) {
    const a = Array.isArray(r.survey_answers) ? r.survey_answers[0] : r.survey_answers;
    lines.push(
      [
        r.created_at.slice(0, 10),
        r.would_buy ? t["val.yes"] : t["val.no"],
        a?.price_willing ?? "",
        freq(a?.frequency ?? null),
        a?.reason ?? "",
      ]
        .map(cell)
        .join(","),
    );
  }

  const slug = c.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "concept";
  // BOM so Excel opens the file as UTF-8.
  return new Response(`﻿${lines.join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="hijaulab-${slug}-results.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
