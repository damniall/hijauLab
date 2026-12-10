/**
 * The HijauLab mark: an H whose crossbar is a leaf. The white gap beside the
 * leaf and its vein are cut-outs (masks), so the mark sits on any background.
 * Colours default to CSS variables (--mark-bar, --mark-leaf) so the header can
 * switch them for dark scenes; pass hex values where CSS variables don't work
 * (the PNG app icons).
 */
export function BrandMark({
  className,
  bar = "var(--mark-bar, #066b35)",
  leaf = "var(--mark-leaf, #43c75a)",
  width,
  height,
}: {
  className?: string;
  bar?: string;
  leaf?: string;
  width?: number;
  height?: number;
}) {
  return (
    <svg viewBox="12 12 279 248" width={width} height={height} className={className} aria-hidden="true" focusable="false">
      <defs>
        <mask id="hl-mark-gap" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="275">
          <rect x="0" y="0" width="300" height="275" fill="#fff" />
          <path d="M27 262 C 37 205, 64 136, 118 97" fill="none" stroke="#000" strokeWidth="15" />
        </mask>
        <mask id="hl-mark-vein" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="275">
          <rect x="0" y="0" width="300" height="275" fill="#fff" />
          <path d="M50 215 C 85 180, 135 155, 187 144 C 150 160, 105 182, 56 217 Z" fill="#000" />
        </mask>
      </defs>
      <g mask="url(#hl-mark-gap)" fill={bar}>
        <rect x="12" y="12" width="99" height="248" rx="10" />
        <rect x="192" y="12" width="99" height="248" rx="10" />
      </g>
      <path
        mask="url(#hl-mark-vein)"
        fill={leaf}
        d="M47 217 C 62 165, 95 105, 150 88 C 195 76, 240 82, 272 72 C 262 125, 240 165, 205 190 C 175 210, 130 210, 100 214 C 80 216, 60 218, 47 217 Z"
      />
    </svg>
  );
}
