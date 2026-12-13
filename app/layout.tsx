import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Urbanist } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/Header";
import { BottomNav } from "@/components/BottomNav";
import { ChatWidget } from "@/components/ChatWidget";
import { SmoothScroll } from "@/components/scroll-film/SmoothScroll";
import { LangProvider } from "@/components/LangProvider";
import { getLang } from "@/lib/i18n/server";
import { dictionaries } from "@/lib/i18n/dictionaries";
import { getProfile } from "@/lib/server/auth";
import { SITE_URL } from "@/lib/config";
import { EARLY_INSTALL_SCRIPT } from "@/lib/install-prompt";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
/** Logo wordmark only (geometric, heavy, like the HijauLab logo artwork). */
const brandFont = Urbanist({ variable: "--font-brand", subsets: ["latin"], weight: "800" });

export async function generateMetadata(): Promise<Metadata> {
  const t = dictionaries[await getLang()];
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: `HijauLab: ${t.tagline}`, template: "%s · HijauLab" },
    description: t["meta.description"],
    applicationName: "HijauLab",
    appleWebApp: { capable: true, title: "HijauLab", statusBarStyle: "default" },
    openGraph: { siteName: "HijauLab", type: "website", locale: "en_MY" },
  };
}

export const viewport: Viewport = {
  themeColor: "#f6faf7",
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
    <html lang={lang === "ms" ? "ms" : "en"} className={`${geistSans.variable} ${geistMono.variable} ${brandFont.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        {/* Keeps Chrome's one-time install event for the "Download app" button. */}
        <script dangerouslySetInnerHTML={{ __html: EARLY_INSTALL_SCRIPT }} />
        <SmoothScroll />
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
