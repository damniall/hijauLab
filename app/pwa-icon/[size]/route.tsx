import { brandIcon } from "@/lib/brand-icon";

export async function GET(_req: Request, { params }: RouteContext<"/pwa-icon/[size]">) {
  const { size } = await params;
  const px = size === "512" ? 512 : 192;
  const res = brandIcon(px, true);
  res.headers.set("Cache-Control", "public, max-age=604800, immutable");
  return res;
}
