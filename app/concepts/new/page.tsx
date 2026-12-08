import type { Metadata } from "next";
import { ConceptForm, type ConceptDraft } from "@/components/ConceptForm";
import { requireProfile } from "@/lib/server/auth";
import { getT } from "@/lib/i18n/server";
import type { Idea, WasteStream } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("concept.new") };
}

export default async function NewConceptPage({ searchParams }: PageProps<"/concepts/new">) {
  const { supabase, user } = await requireProfile("/concepts/new");
  const { t, lang } = await getT();
  const params = await searchParams;
  const ideaId = typeof params.idea === "string" ? params.idea : null;

  const [{ data: streams }, ideaRes] = await Promise.all([
    supabase.from("waste_streams").select("*").eq("active", true).order("id"),
    ideaId ? supabase.from("ideas").select("*").eq("id", ideaId).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const idea = ideaRes.data as Idea | null;

  // Pre-fill the card from the shortlisted idea.
  const initial: ConceptDraft = {
    idea_id: idea?.id ?? null,
    stream_id: idea?.stream_id ?? null,
    title: idea?.title ?? "",
    problem: "",
    solution: idea?.concept ?? "",
    price_min: 0,
    price_max: 0,
    impact: idea?.impact ?? "",
    image_url: null,
    canvas: {
      inputs: "",
      waste_reused: "",
      customers: idea?.customer ?? "",
      revenue: idea?.revenue_model ?? "",
      cost: "",
    },
    published: false,
  };

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{t("concept.new")}</h1>
      <ConceptForm conceptId={null} initial={initial} streams={(streams ?? []) as WasteStream[]} userId={user.id} lang={lang} />
    </div>
  );
}
