import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ConceptForm } from "@/components/ConceptForm";
import { requireProfile } from "@/lib/server/auth";
import { getT } from "@/lib/i18n/server";
import type { Concept, WasteStream } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("concept.edit") };
}

export default async function EditConceptPage({ params }: PageProps<"/concepts/[id]/edit">) {
  const { id } = await params;
  const { supabase, user } = await requireProfile(`/concepts/${id}/edit`);
  const { t, lang } = await getT();
  const [{ data }, { data: streams }] = await Promise.all([
    supabase.from("concepts").select("*").eq("id", id).maybeSingle(),
    supabase.from("waste_streams").select("*").order("id"),
  ]);
  const c = data as Concept | null;
  if (!c || c.owner_id !== user.id) notFound();

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{t("concept.edit")}</h1>
      <ConceptForm
        conceptId={c.id}
        streams={(streams ?? []) as WasteStream[]}
        userId={user.id}
        lang={lang}
        initial={{
          idea_id: c.idea_id,
          stream_id: c.stream_id,
          title: c.title,
          problem: c.problem,
          solution: c.solution,
          price_min: Number(c.price_min),
          price_max: Number(c.price_max),
          impact: c.impact,
          image_url: c.image_url,
          canvas: c.canvas ?? { inputs: "", waste_reused: "", customers: "", revenue: "", cost: "" },
          published: c.published,
        }}
      />
    </div>
  );
}
