import { ImageResponse } from "next/og";

/** Square HijauLab icon rendered as PNG (favicon, apple icon, PWA icons). */
export function brandIcon(size: number, maskable = false) {
  const pad = maskable ? size * 0.12 : 0;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#1f6f4a", borderRadius: maskable ? 0 : size * 0.22 }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: pad }}>
          <div style={{ fontSize: size * 0.42, lineHeight: 1 }}>🌱</div>
          {size >= 128 && (
            <div style={{ fontSize: size * 0.13, color: "#e8f3ed", fontWeight: 800, marginTop: size * 0.03 }}>HijauLab</div>
          )}
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
