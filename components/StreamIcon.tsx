import { Apple, Cpu, Droplet, Milk, Recycle, Shirt, Wheat, Zap, type LucideIcon } from "lucide-react";

/** Line icon for each waste stream (replaces the emoji stored in waste_streams.icon). */
const ICONS: Record<string, LucideIcon> = {
  food: Apple,
  plastic: Milk,
  textile: Shirt,
  "e-waste": Cpu,
  "agri-waste": Wheat,
  "used-cooking-oil": Droplet,
  energy: Zap,
};

export function StreamIcon({ slug, className = "h-4 w-4" }: { slug?: string | null; className?: string }) {
  const Icon = (slug && ICONS[slug]) || Recycle;
  return <Icon className={className} aria-hidden="true" strokeWidth={2} />;
}
