import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/Header";
import { BottomNav } from "@/components/BottomNav";
import { ChatWidget } from "@/components/ChatWidget";
import { LangProvider } from "@/components/LangProvider";
import { getLang } from "@/lib/i18n/server";
import { dictionaries } from "@/lib/i18n/dictionaries";
import { getProfile } from "@/lib/server/auth";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "HijauLab: Idea hijau, diuji bersama", template: "%s · HijauLab" },
  description:
    "Generate sustainable business ideas with AI and validate them with real community feedback before spending money.",
  applicationName: "HijauLab",
  appleWebApp: { capable: true, title: "HijauLab", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#060a08",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const lang = await getLang();
  const profile = await getProfile();
  const t = dictionaries[lang];
  const showTabs = Boolean(profile?.onboarded);

  return (
    <html lang={lang === "ms" ? "ms" : "en"} className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <LangProvider lang={lang}>
          <Header profile={profile} lang={lang} t={t} />
          <main className={`mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 print:max-w-none print:p-0 ${showTabs ? "pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-8" : ""}`}>{children}</main>
          {showTabs && <BottomNav />}
          {showTabs && <ChatWidget />}
        </LangProvider>
      </body>
    </html>
  );
}
