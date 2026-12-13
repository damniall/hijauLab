import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { ForgotForm } from "./ForgotForm";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("forgot.title") };
}

export default function ForgotPasswordPage() {
  return <ForgotForm />;
}
