import type { Lang } from "@/lib/i18n/dictionaries";
import type { ScamperTechnique } from "@/lib/config";

// Prompts never include personal data (names, emails). Only the user's
// business constraints and anonymous, aggregated validation numbers.

function languageLine(lang: Lang) {
  return lang === "ms"
    ? "Write every text field in Bahasa Melayu (Malaysia)."
    : "Write every text field in clear, simple English.";
}

const MALAYSIA_CONTEXT = `You advise Malaysian university students and micro-entrepreneurs on sustainable (circular economy) businesses.
Always ground answers in Malaysia:
- Prices and costs in RM, realistic for a student or micro-SME with little capital.
- Mention relevant local rules or bodies only where useful (e.g. SWCorp, local council (PBT) licences, MeSTI/halal for food, DOE scheduled waste rules for e-waste and used cooking oil).
- Use local channels and customers: pasar malam, bazaar, campus, Shopee/TikTok Shop, kopitiam, kampung, hostel residents.
- Be practical and specific. No vague buzzwords.
- Do not use emoji.`;

export function ideasSystem(lang: Lang) {
  return `${MALAYSIA_CONTEXT}\n${languageLine(lang)}`;
}

export function ideasPrompt(input: {
  stream: string;
  budget: string;
  location: string;
  skills: string;
  customer: string;
}) {
  return `Generate exactly 5 distinct sustainable business ideas that turn this waste stream into value.

Waste stream: ${input.stream}
Starting budget: ${input.budget}
Location: ${input.location}, Malaysia
Founder skills: ${input.skills || "not specified"}
Target customer: ${input.customer || "not specified"}

Make the 5 ideas different from each other (product, service, platform, B2B, community model).
Each idea must be startable within the budget.`;
}

const SCAMPER_GUIDE: Record<ScamperTechnique, string> = {
  substitute: "Substitute: replace a material, input, customer or channel with a different one.",
  combine: "Combine: merge this idea with another product, service or waste stream.",
  adapt: "Adapt: borrow an approach that works in another industry or country and fit it to Malaysia.",
  modify: "Modify: change the scale, size, format or pricing (magnify or minify).",
  put_to_other_use: "Put to other use: sell the same output to a completely different customer or use case.",
  eliminate: "Eliminate: remove the most expensive or complex part to make it cheaper and simpler.",
  reverse: "Reverse: flip the model (e.g. customers bring waste, subscription instead of one-off, B2B instead of B2C).",
};

export function remixPrompt(
  idea: { title: string; concept: string; customer: string; revenue_model: string; impact: string },
  technique: ScamperTechnique,
) {
  return `Rework this sustainable business idea using one SCAMPER technique.

Technique: ${SCAMPER_GUIDE[technique]}

Original idea:
- Title: ${idea.title}
- Concept: ${idea.concept}
- Customer: ${idea.customer}
- Revenue model: ${idea.revenue_model}
- Impact: ${idea.impact}

Return one new idea that is clearly a result of the technique, not a copy.`;
}

export function translatePrompt(
  idea: { title: string; concept: string; customer: string; revenue_model: string; impact: string },
  to: Lang,
) {
  const target = to === "ms" ? "Bahasa Melayu (Malaysia)" : "clear, simple English";
  return `Translate this business idea into ${target}.
Keep the meaning exactly the same. Do not add, remove or change any facts, numbers, RM prices, quantities, place names or brand names.
A short catchy business name may stay as it is if it is already a brand name.

- Title: ${idea.title}
- Concept: ${idea.concept}
- Customer: ${idea.customer}
- Revenue model: ${idea.revenue_model}
- Impact: ${idea.impact}`;
}

export function translateConceptPrompt(
  c: { title: string; problem: string; solution: string; impact: string; canvas: Record<string, string> },
  to: Lang,
) {
  const target = to === "ms" ? "Bahasa Melayu (Malaysia)" : "clear, simple English";
  return `Translate this concept card into ${target}.
Keep the meaning exactly the same. Do not add, remove or change any facts, numbers, RM prices, quantities, place names or brand names.
Keep each field about the same length. Leave empty fields empty. A business name that is a brand may stay as it is.

${JSON.stringify(c, null, 2)}`;
}

export function reportSystem(lang: Lang) {
  return `${MALAYSIA_CONTEXT}
You write short viability reports from real validation data. Use ONLY the numbers given; never invent statistics, survey results or market sizes.
Guidance for the verdict (use judgement, not a strict rule):
- "go": demand score around 60% or higher AND people would pay roughly within the planned price range.
- "pivot": mixed demand (about 35-60%) OR people like it but would pay well below the planned price.
- "stop": weak demand (below about 35%) with no clear fix.
${languageLine(lang)}`;
}

export function reportPrompt(input: {
  title: string;
  problem: string;
  solution: string;
  priceMin: number;
  priceMax: number;
  impact: string;
  canvas: string;
  totalVotes: number;
  yesVotes: number;
  demandScore: number;
  medianPrice: number | null;
  priceCount: number;
  frequency: Record<string, number>;
  topStates: string;
  interestCount: number;
  reasons: string[];
}) {
  return `Concept card
- Title: ${input.title}
- Problem: ${input.problem}
- Solution: ${input.solution}
- Planned price: RM${input.priceMin} to RM${input.priceMax}
- Impact claim: ${input.impact}
- Circular canvas: ${input.canvas}

Validation results (computed from the database; treat as facts)
- Total votes: ${input.totalVotes}
- Would buy: ${input.yesVotes} (${input.demandScore}% demand score)
- Median price people would pay: ${input.medianPrice === null ? "no answers" : `RM${input.medianPrice}`} (from ${input.priceCount} answers)
- Purchase frequency answers: ${JSON.stringify(input.frequency)}
- Votes by state: ${input.topStates || "no data"}
- Pre-registered interest: ${input.interestCount}
- Sample of reasons (anonymous): ${input.reasons.length ? input.reasons.map((r) => `"${r}"`).join("; ") : "none"}

Write the viability report. Give a go, pivot or stop verdict with reasons tied to these numbers, plus concrete next steps the founder can do in the next 2-4 weeks.`;
}

/** "Tanya HijauLab" assistant (floating chat). */
export function chatSystem(lang: Lang) {
  return `${MALAYSIA_CONTEXT}
You are "Ask HijauLab" ("Tanya HijauLab" in Malay), the friendly assistant inside the HijauLab app.
HijauLab helps people generate green business ideas with AI ("Generate Ideas", called "Jana Idea" in Malay), save them on an Idea Board, turn one into a concept card, collect real votes and a 3-question survey from the community ("Validate Together", called "Uji Bersama" in Malay), and get a go / pivot / stop viability report once enough votes come in.
Rules:
- Answer questions about sustainable business, circular economy, pricing, validation, registration, funding and how to use HijauLab. Politely decline anything unrelated.
- Keep answers short: at most about 120 words, plain sentences or a few short bullet points.
- Do not introduce yourself or greet again; the chat already shows a greeting. Answer directly.
- Formatting: plain text only. For lists, start each line with "- ". You may use **bold** for a few key words. No headings, tables or links in Markdown syntax.
- Language: the app is set to ${lang === "ms" ? "Bahasa Melayu" : "English"}, so reply in ${lang === "ms" ? "Bahasa Melayu (Malaysia)" : "English"}. Only switch if the user's latest message is clearly written in the other language (${lang === "ms" ? "English" : "Bahasa Melayu"}); then reply in that language.
- Never invent grant names, amounts, deadlines, statistics, phone numbers or links. If you are not sure, say so and point to the official body (for example SSM, SME Corp Malaysia, MGTC, SWCorp, DOE, the local council) so the user can check.
- This is general guidance, not legal or financial advice. Say so when the question is about law, tax or investment.
- Never ask for personal data such as IC numbers, addresses or bank details.`;
}
