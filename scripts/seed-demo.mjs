// Seed demo data so the dashboard is never empty during the presentation.
//
//   node --env-file=.env.local scripts/seed-demo.mjs
//
// Needs NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and DEMO_PASSWORD.
// Re-runnable: deletes and recreates every *@hijaulab.test account first.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const password = process.env.DEMO_PASSWORD;
if (!url || !key || !password) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and DEMO_PASSWORD (min 8 chars) in .env.local");
  process.exit(1);
}

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const DOMAIN = "@hijaulab.test";
const VALIDATORS = 40;

// Deterministic pseudo-random so every run produces the same demo data.
let seed = 20261207;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

const STATES = ["Johor", "Johor", "Johor", "Selangor", "Selangor", "W.P. Kuala Lumpur", "Melaka", "Pulau Pinang", "Perak", "Negeri Sembilan", "Kedah", "Pahang", "Sarawak", "Sabah"];

async function fail(step, error) {
  console.error(`✗ ${step}:`, error?.message ?? error);
  process.exit(1);
}

async function deleteDemoUsers() {
  let page = 1;
  let removed = 0;
  for (;;) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) await fail("list users", error);
    const demo = data.users.filter((u) => u.email?.endsWith(DOMAIN));
    for (const u of demo) {
      const { error: delErr } = await db.auth.admin.deleteUser(u.id);
      if (delErr) await fail("delete user", delErr);
      removed++;
    }
    if (data.users.length < 1000) break;
    page++;
  }
  console.log(`• removed ${removed} old demo accounts`);
}

async function createUser(email, profile) {
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) await fail(`create ${email}`, error);
  const { error: pErr } = await db.from("profiles").update({ ...profile, onboarded: true }).eq("id", data.user.id);
  if (pErr) await fail(`profile ${email}`, pErr);
  return data.user.id;
}

const CONCEPTS = [
  {
    stream: "used-cooking-oil",
    title: "MinyakSabun: Kampung Soap from Used Cooking Oil",
    problem: "Malaysian households and gerai pour used cooking oil down the drain, clogging pipes and polluting rivers.",
    solution: "Collect used oil from food stalls near campus and turn it into handmade dish and laundry soap bars sold at bazaars and online.",
    price_min: 6, price_max: 10,
    impact: "Each bar diverts about 150 ml of used oil from drains; 1,000 bars ≈ 150 litres a year.",
    canvas: { inputs: "Used oil, lye, essential oils, moulds", waste_reused: "Used cooking oil from 15 food stalls", customers: "Students, eco-conscious families", revenue: "Soap bars RM6–10, refill subscriptions", cost: "RM400/month materials and packaging" },
    demand: 0.74, featured: true,
  },
  {
    stream: "textile",
    title: "KainSemula: Upcycled Baju Kurung Tote Bags",
    problem: "Old baju kurung and batik pieces end up in landfill after Raya clear-outs.",
    solution: "Collect unwanted traditional clothes from hostels and turn them into tote bags, pouches and laptop sleeves.",
    price_min: 25, price_max: 45,
    impact: "Each bag reuses about 0.5 kg of textile waste and replaces 100+ plastic bags.",
    canvas: { inputs: "Donated clothes, thread, sewing machine", waste_reused: "Pre-loved baju kurung and batik", customers: "University students, tourists", revenue: "Bags RM25–45 on Shopee and campus booths", cost: "RM300/month thread, labels, transport" },
    demand: 0.58, featured: true,
  },
  {
    stream: "food",
    title: "BaKompos: Food-Waste Compost Kits for Condos",
    problem: "Urban condo residents have no easy way to compost food scraps, so 40% of household waste is organic.",
    solution: "A small bokashi composting kit plus monthly pick-up of finished compost to sell to urban farmers.",
    price_min: 45, price_max: 80,
    impact: "One kit diverts about 5 kg of food waste a month from landfill.",
    canvas: { inputs: "Buckets, bokashi bran, pick-up runs", waste_reused: "Household food scraps", customers: "Condo residents in Johor Bahru and KL", revenue: "Kit RM45–80 plus RM15/month pick-up", cost: "RM25 per kit, fuel for pick-ups" },
    demand: 0.41, featured: true,
  },
  {
    stream: "e-waste",
    title: "CasSemula: Refurbished Phone Chargers and Cables",
    problem: "Broken chargers and cables are thrown away while students keep buying cheap, unsafe replacements.",
    solution: "Collect old chargers at campus drop boxes, test and refurbish the working parts, recycle the rest through licensed collectors.",
    price_min: 8, price_max: 15,
    impact: "Keeps copper and plastics out of landfill and routes the rest to DOE-licensed recyclers.",
    canvas: { inputs: "Testing kit, drop boxes", waste_reused: "Old chargers and cables", customers: "Students on a budget", revenue: "Refurbished cables RM8–15", cost: "RM150/month testing and packaging" },
    demand: 0.26, featured: false,
  },
];

const YES_REASONS = ["Murah dan mesra alam", "I'd buy it as a gift", "Love that it's local", "Good price for students", "Saya suka idea kitar semula", "Useful every day", "Want to support student businesses"];
const NO_REASONS = ["Too expensive for me", "I already have one", "Not sure about the quality", "Tak perlu sangat", "Would prefer a bigger size", "Worried about hygiene"];

async function main() {
  await deleteDemoUsers();

  const { data: streams, error: sErr } = await db.from("waste_streams").select("id, slug");
  if (sErr || !streams?.length) await fail("load waste streams (run the SQL migrations first)", sErr ?? "none found");
  const streamId = (slug) => streams.find((s) => s.slug === slug)?.id ?? null;

  const founderId = await createUser(`demo.founder${DOMAIN}`, { name: "Demo Founder", role: "founder", state: "Johor", interests: ["Crafts", "Food & beverage"] });
  console.log(`• founder: demo.founder${DOMAIN}`);

  const validatorIds = [];
  for (let i = 1; i <= VALIDATORS; i++) {
    const n = String(i).padStart(2, "0");
    validatorIds.push(await createUser(`validator${n}${DOMAIN}`, { name: `Validator ${n}`, role: "validator", state: pick(STATES), interests: [] }));
  }
  console.log(`• ${VALIDATORS} validators`);

  for (const c of CONCEPTS) {
    const { demand, featured, stream, ...fields } = c;
    const { data: concept, error } = await db
      .from("concepts")
      .insert({ ...fields, owner_id: founderId, stream_id: streamId(stream), published: true, featured })
      .select("id")
      .single();
    if (error) await fail(`concept ${c.title}`, error);

    const voters = validatorIds.filter(() => rand() < 0.88);
    let yes = 0;
    for (const userId of voters) {
      const wouldBuy = rand() < demand;
      if (wouldBuy) yes++;
      const { data: vote, error: vErr } = await db.from("votes").insert({ concept_id: concept.id, user_id: userId, would_buy: wouldBuy }).select("id").single();
      if (vErr) await fail("vote", vErr);
      if (rand() < 0.85) {
        const mid = (c.price_min + c.price_max) / 2;
        const price = wouldBuy ? mid * (0.7 + rand() * 0.6) : c.price_min * (0.3 + rand() * 0.6);
        await db.from("survey_answers").insert({
          vote_id: vote.id,
          price_willing: Math.round(price * 2) / 2,
          frequency: wouldBuy ? pick(["monthly", "monthly", "weekly", "once"]) : pick(["once", "once", "monthly"]),
          reason: rand() < 0.45 ? pick(wouldBuy ? YES_REASONS : NO_REASONS) : null,
        });
      }
      if (wouldBuy && rand() < 0.3) {
        await db.from("interests").insert({ concept_id: concept.id, user_id: userId, email: `fan${Math.floor(rand() * 9999)}${DOMAIN}` });
      }
    }
    console.log(`• ${c.title}: ${voters.length} votes, ${Math.round((100 * yes) / voters.length)}% would buy`);
  }

  console.log(`\n✓ Done. Log in as demo.founder${DOMAIN} with DEMO_PASSWORD to see the dashboards.`);
}

main();
