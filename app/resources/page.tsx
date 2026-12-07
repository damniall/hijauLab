import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Resources" };

// H1: static green resource library (designed screen).
const GROUPS = [
  {
    title: "Funding and support",
    items: [
      { name: "SME Corp Malaysia", desc: "Programmes and grants for micro and small businesses.", url: "https://www.smecorp.gov.my" },
      { name: "Malaysian Green Technology and Climate Change Corporation (MGTC)", desc: "Green technology financing and certification.", url: "https://www.mgtc.gov.my" },
      { name: "TEKUN Nasional", desc: "Micro-financing for small entrepreneurs.", url: "https://www.tekun.gov.my" },
      { name: "Cradle Fund", desc: "Early-stage funding for tech start-ups.", url: "https://www.cradle.com.my" },
    ],
  },
  {
    title: "Waste and recycling",
    items: [
      { name: "SWCorp", desc: "Solid waste management and recycling information.", url: "https://www.swcorp.gov.my" },
      { name: "Department of Environment (DOE)", desc: "Rules on scheduled waste, including e-waste and used oil.", url: "https://www.doe.gov.my" },
      { name: "KPKT", desc: "Ministry of Local Government Development: solid waste policy.", url: "https://www.kpkt.gov.my" },
    ],
  },
  {
    title: "Learn",
    items: [
      { name: "UN SDG 9: Industry, Innovation and Infrastructure", desc: "Target 9.b: domestic technology development and innovation.", url: "https://sdgs.un.org/goals/goal9" },
      { name: "UN SDG 12: Responsible Consumption and Production", desc: "Reduce waste through prevention, reduction, recycling and reuse.", url: "https://sdgs.un.org/goals/goal12" },
      { name: "Ellen MacArthur Foundation", desc: "Circular economy guides and case studies.", url: "https://www.ellenmacarthurfoundation.org" },
    ],
  },
];

export default async function ResourcesPage() {
  const { t } = await getT();
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{t("nav.resources")}</h1>
      {GROUPS.map((g) => (
        <section key={g.title} className="space-y-2">
          <h2 className="text-lg font-bold text-brand">{g.title}</h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {g.items.map((i) => (
              <li key={i.url}>
                <a href={i.url} target="_blank" rel="noreferrer" className="card block hover:border-brand">
                  <span className="inline-flex items-center gap-1 font-semibold">{i.name} <ArrowUpRight className="h-4 w-4 text-muted" aria-hidden="true" /></span>
                  <span className="block text-sm text-muted">{i.desc}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
