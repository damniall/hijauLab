import { ImageResponse } from "next/og";
import { BrandMark } from "@/components/BrandMark";

/**
 * Square HijauLab icon rendered as PNG (favicon, apple icon, PWA icons):
 * the leaf-H mark on white. Maskable icons keep the mark inside the safe zone.
 */
export function brandIcon(size: number, maskable = false) {
  const mark = size * (maskable ? 0.56 : 0.78);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#ffffff", borderRadius: maskable ? 0 : size * 0.22 }}>
        <BrandMark width={mark} height={(mark * 248) / 279} bar="#066b35" leaf="#43c75a" />
      </div>
    ),
    { width: size, height: size },
  );
}
