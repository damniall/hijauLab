import type { Metadata } from "next";
import { GenerateForm } from "./GenerateForm";
import { LabOverview } from "@/components/LabOverview";
import { requireProfile } from "@/lib/server/auth";
import { getT } from "@/lib/i18n/server";
import type { WasteStream } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("gen.title") };
}

export default async function GeneratePage() {
  const { supabase, profile } = await requireProfile("/generate");
  const { t, lang } = await getT();
  const { data } = await supabase.from("waste_streams").select("*").eq("active", true).order("id");
  const streams = (data ?? []) as WasteStream[];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{t("gen.title")}</h1>
        <p className="text-sm text-muted">{t("gen.sub")}</p>
      </header>
      <GenerateForm streams={streams} lang={lang} defaultState={profile.state ?? ""} defaultSkills={profile.skills ?? ""} />
      <LabOverview supabase={supabase} profile={profile} />
    </div>
  );
}
