import type { Metadata } from "next";
import Link from "next/link";
import { IdeaBoard } from "./IdeaBoard";
import { requireProfile } from "@/lib/server/auth";
import { getT } from "@/lib/i18n/server";
import type { Idea, WasteStream } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("ideas.title") };
}

export default async function IdeasPage() {
  const { supabase } = await requireProfile("/ideas");
  const { t } = await getT();
  const [{ data: ideas }, { data: streams }] = await Promise.all([
    supabase.from("ideas").select("*").order("rank", { ascending: true }).order("created_at", { ascending: false }),
    supabase.from("waste_streams").select("*"),
  ]);
  const slugs = Object.fromEntries(((streams ?? []) as WasteStream[]).map((s) => [s.id, s.slug]));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{t("ideas.title")}</h1>
        </div>
        <Link href="/generate" className="btn-primary">{t("home.startGenerate")}</Link>
      </header>
      <IdeaBoard ideas={(ideas ?? []) as Idea[]} slugs={slugs} />
    </div>
  );
}
