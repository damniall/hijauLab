import { StreamIcon } from "./StreamIcon";

/** Gradient per waste stream; all stay in the green family so the site feels like one brand. */
const PALETTE: Record<string, string> = {
  food: "from-emerald-950 via-green-700 to-lime-500",
  plastic: "from-emerald-950 via-teal-700 to-cyan-400",
  textile: "from-emerald-950 via-emerald-700 to-teal-300",
  "e-waste": "from-zinc-950 via-emerald-800 to-teal-400",
  "agri-waste": "from-green-950 via-lime-800 to-yellow-400",
  "used-cooking-oil": "from-emerald-950 via-green-800 to-amber-400",
  energy: "from-emerald-950 via-teal-800 to-yellow-300",
};

// Fixed positions so server and client render the same pattern.
const SPECKS = [
  { x: 8, y: 14, r: -18, s: 22 }, { x: 30, y: 70, r: 12, s: 18 }, { x: 52, y: 10, r: 28, s: 16 },
  { x: 74, y: 58, r: -8, s: 24 }, { x: 90, y: 18, r: 20, s: 18 }, { x: 16, y: 44, r: 34, s: 14 },
  { x: 62, y: 84, r: -26, s: 16 }, { x: 86, y: 86, r: 8, s: 20 }, { x: 40, y: 34, r: -32, s: 12 },
];

/**
 * Cover strip for concept cards without an uploaded photo: stream gradient,
 * a faint icon pattern and soft highlights. No centre badge (it read as a
 * missing image); the cards make it a slim band that holds their chips.
 */
export function StreamCover({ slug }: { slug?: string | null }) {
  const gradient = (slug && PALETTE[slug]) || "from-emerald-950 via-emerald-700 to-emerald-400";
  return (
    <div className={`relative h-full w-full overflow-hidden bg-gradient-to-br ${gradient}`} aria-hidden="true">
      <div className="absolute -left-16 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgba(255,255,255,0.22),transparent)]" />
      <div className="absolute -bottom-28 -right-16 h-80 w-80 rounded-full bg-[radial-gradient(closest-side,rgba(0,0,0,0.35),transparent)]" />
      {SPECKS.map((p, i) => (
        <span
          key={i}
          className="absolute text-white/[0.12]"
          style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.s, height: p.s, transform: `translate(-50%, -50%) rotate(${p.r}deg)` }}
        >
          <StreamIcon slug={slug} className="h-full w-full" />
        </span>
      ))}
      <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/25 to-transparent" />
    </div>
  );
}
