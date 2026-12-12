import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { BrandMark } from "@/components/BrandMark";

/** Link-preview cards (WhatsApp, Telegram, X...). 1200x630, rendered with next/og. */
export const OG_SIZE = { width: 1200, height: 630 };

const INK = "#0a120f";
const CREAM = "#efebe1";
const GREEN = "#4ade80";

/** Stream gradients, matching StreamCover (green family). */
const STREAM_BG: Record<string, string> = {
  food: "linear-gradient(135deg, #022c22, #15803d 55%, #84cc16)",
  plastic: "linear-gradient(135deg, #022c22, #0f766e 55%, #22d3ee)",
  textile: "linear-gradient(135deg, #022c22, #047857 55%, #5eead4)",
  "e-waste": "linear-gradient(135deg, #09090b, #065f46 55%, #2dd4bf)",
  "agri-waste": "linear-gradient(135deg, #052e16, #3f6212 55%, #facc15)",
  "used-cooking-oil": "linear-gradient(135deg, #022c22, #166534 55%, #fbbf24)",
  energy: "linear-gradient(135deg, #022c22, #115e59 55%, #fde047)",
};
const DEFAULT_BG = "linear-gradient(135deg, #022c22, #047857 55%, #34d399)";

function Brand({ size = 40 }: { size?: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: size * 0.3 }}>
      <BrandMark width={size} height={(size * 248) / 279} bar="#eef5ef" leaf={GREEN} />
      <div style={{ display: "flex", fontSize: size * 0.8, fontWeight: 800, letterSpacing: -1 }}>
        <span style={{ color: "#eef5ef" }}>Hijau</span>
        <span style={{ color: GREEN }}>Lab</span>
      </div>
    </div>
  );
}

// Urbanist (the brand font, OFL): satori needs TTF files, see assets/fonts.
let fonts: Promise<{ name: string; data: Buffer; weight: 500 | 800; style: "normal" }[]> | null = null;
function loadFonts() {
  fonts ??= Promise.all(
    ([[500, "Urbanist-Medium.ttf"], [800, "Urbanist-ExtraBold.ttf"]] as const).map(async ([weight, file]) => ({
      name: "Urbanist",
      data: await readFile(join(process.cwd(), "assets", "fonts", file)),
      weight,
      style: "normal" as const,
    })),
  );
  return fonts;
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** Site-wide card: the hero line over the farm footage. `photo` is a data URI or absolute URL. */
export async function siteCard({ photo, tagline }: { photo?: string; tagline: string }) {
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: INK, color: CREAM, position: "relative", fontFamily: "Urbanist" }}>
        {photo && <img src={photo} alt="" width={1200} height={630} style={{ position: "absolute", inset: 0, width: 1200, height: 630, objectFit: "cover" }} />}
        <div style={{ position: "absolute", inset: 0, display: "flex", background: "linear-gradient(90deg, rgba(5,5,4,0.92) 0%, rgba(5,5,4,0.7) 45%, rgba(5,5,4,0.1) 100%)" }} />
        <div style={{ position: "relative", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "56px 64px", width: "100%" }}>
          <Brand size={44} />
          <div style={{ display: "flex", flexDirection: "column", fontSize: 118, fontWeight: 800, lineHeight: 0.9, letterSpacing: -6 }}>
            <span style={{ color: "#ffffff" }}>trash.</span>
            <span style={{ color: "#ffffff" }}>test.</span>
            <span style={{ color: GREEN }}>thrive.</span>
          </div>
          <div style={{ display: "flex", fontSize: 30, color: "rgba(239,235,225,0.85)" }}>{tagline}</div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: await loadFonts() },
  );
}

/** One concept card: what it is, the planned price, and the ask to vote. */
export async function conceptCard(c: { title: string; problem: string; stream?: string; slug?: string; priceMin: number; priceMax: number; photo?: string | null; ask: string; cta: string }) {
  const price = c.priceMax > c.priceMin ? `RM${c.priceMin} – RM${c.priceMax}` : `RM${c.priceMin}`;
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: INK, color: CREAM, fontFamily: "Urbanist" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 720, padding: "52px 56px" }}>
          <Brand size={38} />
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {c.stream && (
              <div style={{ display: "flex" }}>
                <span style={{ display: "flex", border: `2px solid ${GREEN}`, color: GREEN, borderRadius: 999, padding: "6px 18px", fontSize: 24, fontWeight: 700 }}>{c.stream}</span>
              </div>
            )}
            <div style={{ display: "flex", fontSize: c.title.length > 48 ? 50 : 60, fontWeight: 800, lineHeight: 1.05, letterSpacing: -1.5, color: "#ffffff" }}>{clip(c.title, 90)}</div>
            {c.problem && <div style={{ display: "flex", fontSize: 24, lineHeight: 1.35, color: "rgba(239,235,225,0.7)" }}>{clip(c.problem, 130)}</div>}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <span style={{ display: "flex", background: GREEN, color: INK, borderRadius: 999, padding: "12px 28px", fontSize: 28, fontWeight: 800 }}>{c.cta}</span>
          </div>
        </div>
        <div style={{ display: "flex", position: "relative", width: 480, height: 630, background: (c.slug && STREAM_BG[c.slug]) || DEFAULT_BG }}>
          {c.photo && <img src={c.photo} alt="" width={480} height={630} style={{ position: "absolute", inset: 0, width: 480, height: 630, objectFit: "cover" }} />}
          <div style={{ position: "absolute", inset: 0, display: "flex", background: "linear-gradient(180deg, rgba(0,0,0,0.05), rgba(0,0,0,0.55))" }} />
          <div style={{ position: "absolute", left: 40, right: 40, bottom: 48, display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", fontSize: 40, fontWeight: 800, lineHeight: 1.05, color: "#ffffff" }}>{c.ask}</div>
            <div style={{ display: "flex" }}>
              <span style={{ display: "flex", background: "#ffffff", color: "#14532d", borderRadius: 999, padding: "8px 22px", fontSize: 28, fontWeight: 800 }}>{price}</span>
            </div>
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: await loadFonts() },
  );
}
