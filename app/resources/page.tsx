import type { DictKey } from "@/lib/i18n/dictionaries";
import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("nav.resources") };
}

// H1: static green resource library (designed screen).
// Titles and descriptions are dictionary keys; organisation names stay as they are.
const GROUPS: { title: DictKey; items: { name: string; nameMs?: string; desc: DictKey; url: string }[] }[] = [
  {
    title: "res.funding",
    items: [
      { name: "SME Corp Malaysia", desc: "res.smecorp", url: "https://www.smecorp.gov.my" },
      { name: "Malaysian Green Technology and Climate Change Corporation (MGTC)", nameMs: "Perbadanan Teknologi Hijau dan Perubahan Iklim Malaysia (MGTC)", desc: "res.mgtc", url: "https://www.mgtc.gov.my" },
      { name: "TEKUN Nasional", desc: "res.tekun", url: "https://www.tekun.gov.my" },
      { name: "Cradle Fund", desc: "res.cradle", url: "https://www.cradle.com.my" },
    ],
  },
  {
    title: "res.waste",
    items: [
      { name: "SWCorp", desc: "res.swcorp", url: "https://www.swcorp.gov.my" },
      { name: "Department of Environment (DOE)", nameMs: "Jabatan Alam Sekitar (JAS)", desc: "res.doe", url: "https://www.doe.gov.my" },
      { name: "KPKT", nameMs: "KPKT", desc: "res.kpkt", url: "https://www.kpkt.gov.my" },
    ],
  },
  {
    title: "res.learn",
    items: [
      { name: "UN SDG 9: Industry, Innovation and Infrastructure", nameMs: "SDG 9 PBB: Industri, Inovasi dan Infrastruktur", desc: "res.sdg9", url: "https://sdgs.un.org/goals/goal9" },
      { name: "UN SDG 12: Responsible Consumption and Production", nameMs: "SDG 12 PBB: Penggunaan dan Pengeluaran Bertanggungjawab", desc: "res.sdg12", url: "https://sdgs.un.org/goals/goal12" },
      { name: "Ellen MacArthur Foundation", desc: "res.emf", url: "https://www.ellenmacarthurfoundation.org" },
    ],
  },
];

export default async function ResourcesPage() {
  const { t, lang } = await getT();
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{t("nav.resources")}</h1>
      {GROUPS.map((g) => (
        <section key={g.title} className="space-y-2">
          <h2 className="text-lg font-bold text-brand">{t(g.title)}</h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {g.items.map((i) => (
              <li key={i.url}>
                <a href={i.url} target="_blank" rel="noreferrer" className="card block hover:border-brand">
                  <span className="inline-flex items-center gap-1 font-semibold">{lang === "ms" && i.nameMs ? i.nameMs : i.name} <ArrowUpRight className="h-4 w-4 text-muted" aria-hidden="true" /></span>
                  <span className="block text-sm text-muted">{t(i.desc)}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
