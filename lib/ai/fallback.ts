import type { Lang } from "@/lib/i18n/dictionaries";
import type { AiReport } from "@/lib/validation/schemas";
import type { ConceptStats } from "@/lib/types";

/**
 * Offline fallbacks used when every AI model is busy, so a live demo never
 * dead-ends. They use only the real numbers; nothing here is invented.
 */

const rm = (n: number) => `RM${Number(n).toLocaleString("en-MY", { maximumFractionDigits: 2 })}`;

/** Rule-based viability report with the same shape as the AI report. */
export function ruleBasedReport(input: {
  title: string;
  priceMin: number;
  priceMax: number;
  stats: ConceptStats;
  lang: Lang;
}): AiReport {
  const { stats, priceMin, priceMax, lang } = input;
  const ms = lang === "ms";
  const demand = Number(stats.demand_score);
  const median = stats.median_price === null ? null : Number(stats.median_price);
  const priceOk = median === null || median >= priceMin * 0.85;
  const verdict: AiReport["verdict"] = demand >= 60 && priceOk ? "go" : demand >= 35 ? "pivot" : "stop";

  const freq = stats.frequency_yes ?? stats.frequency;
  const repeat = (freq?.monthly ?? 0) + (freq?.weekly ?? 0) + (freq?.daily ?? 0);
  const topState = stats.states[0]?.state;
  const medianText = median === null ? (ms ? "tiada jawapan harga" : "no price answers") : rm(median);

  const headline = {
    go: ms ? `Permintaan kukuh: ${demand.toFixed(0)}% akan beli.` : `Strong demand: ${demand.toFixed(0)}% would buy.`,
    pivot: ms ? `Minat bercampur: ${demand.toFixed(0)}% akan beli. Ubah sesuatu sebelum melabur.` : `Mixed interest: ${demand.toFixed(0)}% would buy. Change something before you invest.`,
    stop: ms ? `Permintaan lemah: hanya ${demand.toFixed(0)}% akan beli.` : `Weak demand: only ${demand.toFixed(0)}% would buy.`,
  }[verdict];

  const summary = ms
    ? `Daripada ${stats.total_votes} undi, ${stats.yes_votes} orang (${demand.toFixed(1)}%) berkata mereka akan beli. Harga median yang sanggup dibayar ialah ${medianText}, berbanding harga dirancang ${rm(priceMin)} hingga ${rm(priceMax)}. ${stats.interest_count} orang mendaftar minat untuk dimaklumkan semasa pelancaran.`
    : `Out of ${stats.total_votes} votes, ${stats.yes_votes} people (${demand.toFixed(1)}%) said they would buy. The median price people would pay is ${medianText}, against a planned price of ${rm(priceMin)} to ${rm(priceMax)}. ${stats.interest_count} people pre-registered to hear about the launch.`;

  const strengths: string[] = [];
  const risks: string[] = [];
  if (demand >= 50) strengths.push(ms ? `${demand.toFixed(0)}% daripada pengundi akan membeli.` : `${demand.toFixed(0)}% of voters would buy.`);
  else risks.push(ms ? `Hanya ${demand.toFixed(0)}% akan membeli; kebanyakan orang belum yakin.` : `Only ${demand.toFixed(0)}% would buy; most people are not convinced yet.`);
  if (median !== null && priceOk) strengths.push(ms ? `Harga median ${rm(median)} sepadan dengan julat harga dirancang.` : `The median price of ${rm(median)} fits the planned price range.`);
  if (median !== null && !priceOk) risks.push(ms ? `Orang sanggup bayar ${rm(median)}, lebih rendah daripada harga dirancang ${rm(priceMin)}.` : `People would pay ${rm(median)}, below the planned ${rm(priceMin)}.`);
  if (repeat > 0) strengths.push(ms ? `${repeat} responden akan membeli secara berulang (bulanan atau lebih kerap).` : `${repeat} respondents would buy repeatedly (monthly or more often).`);
  if (stats.interest_count > 0) strengths.push(ms ? `${stats.interest_count} orang sudah mendaftar minat.` : `${stats.interest_count} people already pre-registered.`);
  if (topState) strengths.push(ms ? `Sokongan paling ramai datang dari ${topState}.` : `Most support comes from ${topState}.`);
  if (stats.total_votes < 50) risks.push(ms ? `Sampel masih kecil (${stats.total_votes} undi); kumpul lebih banyak undi untuk keyakinan.` : `The sample is still small (${stats.total_votes} votes); collect more for confidence.`);
  if (risks.length === 0) risks.push(ms ? "Undi bukan jualan sebenar; sahkan dengan pra-pesanan kecil." : "Votes are not real sales yet; confirm with a small pre-order.");

  const next_steps = {
    go: ms
      ? ["Jalankan rintis kecil dengan 20 hingga 30 unit.", "Hubungi orang yang mendaftar minat untuk pra-pesanan.", "Jejak kos sebenar setiap unit semasa rintis."]
      : ["Run a small pilot of 20 to 30 units.", "Contact the people who pre-registered and ask for pre-orders.", "Track the real cost per unit during the pilot."],
    pivot: ms
      ? ["Baca sebab dalam tinjauan untuk melihat apa yang menghalang orang.", "Uji harga, pelanggan sasaran atau ciri produk yang berbeza.", "Terbitkan kad baharu dan kumpul undi semula."]
      : ["Read the survey reasons to see what holds people back.", "Test a different price, target customer or product feature.", "Publish an updated card and collect votes again."],
    stop: ms
      ? ["Simpan modal anda; jangan melabur lagi dalam versi ini.", "Kembali ke Jana Idea untuk aliran sisa yang sama.", "Gunakan SCAMPER untuk mengolah semula idea terbaik anda."]
      : ["Keep your savings; do not invest further in this version.", "Go back to the generator for the same waste stream.", "Use SCAMPER to rework your strongest idea."],
  }[verdict];

  return { verdict, headline, summary, strengths: strengths.slice(0, 4), risks: risks.slice(0, 4), next_steps };
}

/** Canned assistant answers, matched by keyword, for when the AI is unavailable. */
const FAQ: { keys: string[]; en: string; ms: string }[] = [
  {
    keys: ["grant", "geran", "fund", "dana", "loan", "pinjaman", "money", "modal", "capital"],
    en: "For green business funding in Malaysia, start with the official sites of SME Corp Malaysia, the Malaysian Green Technology and Climate Change Corporation (MGTC) and your state's entrepreneur agency. Programmes and amounts change often, so check their latest calls before applying. Your HijauLab validation certificate helps show real demand.",
    ms: "Untuk pembiayaan perniagaan hijau di Malaysia, mulakan dengan laman rasmi SME Corp Malaysia, Perbadanan Teknologi Hijau dan Perubahan Iklim Malaysia (MGTC) dan agensi usahawan negeri anda. Program dan jumlah sering berubah, jadi semak tawaran terkini sebelum memohon. Sijil pengesahan HijauLab anda membantu menunjukkan permintaan sebenar.",
  },
  {
    keys: ["register", "daftar", "ssm", "licen", "lesen", "permit", "legal"],
    en: "Most small businesses register with SSM (Suruhanjaya Syarikat Malaysia), either as a sole proprietor or a Sdn Bhd. Food products usually also need a food handler course and premises approval from your local council. Check SSM and your local council (PBT) for the current steps.",
    ms: "Kebanyakan perniagaan kecil mendaftar dengan SSM (Suruhanjaya Syarikat Malaysia), sama ada sebagai pemilikan tunggal atau Sdn Bhd. Produk makanan biasanya memerlukan kursus pengendali makanan dan kelulusan premis daripada PBT. Semak SSM dan PBT anda untuk langkah terkini.",
  },
  {
    keys: ["price", "harga", "pricing", "cost", "kos", "margin", "untung", "profit"],
    en: "A simple start: add up your cost per unit (materials, packaging, transport, your time), then compare it with the median price on your insight dashboard. If people would pay well below your cost, try a cheaper format or a different customer before launching.",
    ms: "Permulaan mudah: kira kos seunit (bahan, pembungkusan, pengangkutan, masa anda), kemudian bandingkan dengan harga median di papan pemuka anda. Jika orang sanggup bayar jauh lebih rendah daripada kos, cuba format lebih murah atau pelanggan berbeza sebelum melancar.",
  },
  {
    keys: ["vote", "undi", "swipe", "leret", "validat", "sah", "survey", "tinjauan", "30"],
    en: "Publish your concept card, then share its link or QR code with people who match your target customer: classmates, bazaar visitors, WhatsApp groups. Your viability report unlocks once the card has enough votes. Friends who always say yes are not a fair test, so aim for strangers too.",
    ms: "Terbitkan kad konsep anda, kemudian kongsi pautan atau kod QR kepada orang yang sepadan dengan pelanggan sasaran: rakan kelas, pengunjung bazar, kumpulan WhatsApp. Laporan daya maju dibuka apabila kad cukup undi. Rakan yang sentiasa setuju bukan ujian yang adil, jadi cuba dapatkan orang yang tidak dikenali juga.",
  },
  {
    keys: ["recycl", "kitar", "waste", "sisa", "plastic", "plastik", "oil", "minyak"],
    en: "SWCorp (Solid Waste Management and Public Cleansing Corporation) and your local council publish recycling and waste rules and collection programmes. For used cooking oil and e-waste, use licensed collectors so your business stays compliant.",
    ms: "SWCorp (Perbadanan Pengurusan Sisa Pepejal dan Pembersihan Awam) dan PBT anda menerbitkan peraturan kitar semula dan program pengumpulan. Untuk minyak masak terpakai dan e-sisa, gunakan pengumpul berlesen supaya perniagaan anda patuh peraturan.",
  },
];

export function fallbackChatReply(question: string, lang: Lang): string {
  const q = question.toLowerCase();
  const hit = FAQ.find((f) => f.keys.some((k) => q.includes(k)));
  const offline =
    lang === "ms"
      ? "(Pembantu AI sedang sibuk, jadi ini jawapan ringkas yang tersedia.)\n\n"
      : "(The AI assistant is busy right now, so here is a quick built-in answer.)\n\n";
  if (hit) return offline + (lang === "ms" ? hit.ms : hit.en);
  return lang === "ms"
    ? `${offline}Saya boleh bantu tentang geran, pendaftaran SSM, harga, cara mengumpul undi dan kitar semula. Cuba tanya semula sebentar lagi, atau lihat halaman Sumber untuk pautan rasmi.`
    : `${offline}I can help with grants, SSM registration, pricing, collecting votes and recycling. Please ask again in a moment, or see the Resources page for official links.`;
}
