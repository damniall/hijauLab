import { redirect } from "next/navigation";

/** The old dashboard now lives on the Generate Ideas page ("Your lab"). */
export default function DashboardPage() {
  redirect("/generate");
}
