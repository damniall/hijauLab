"use client";

import { createContext, useContext } from "react";
import { dictionaries, type DictKey, type Lang } from "@/lib/i18n/dictionaries";

const LangContext = createContext<Lang>("en");

export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export function useT() {
  const lang = useContext(LangContext);
  const dict = dictionaries[lang];
  return { lang, t: (key: DictKey) => dict[key] };
}
