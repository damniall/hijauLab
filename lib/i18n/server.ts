import "server-only";
import { cookies } from "next/headers";
import { dictionaries, LANG_COOKIE, type DictKey, type Lang } from "./dictionaries";

export async function getLang(): Promise<Lang> {
  const value = (await cookies()).get(LANG_COOKIE)?.value;
  return value === "ms" ? "ms" : "en";
}

export async function getT() {
  const lang = await getLang();
  const dict = dictionaries[lang];
  return { lang, t: (key: DictKey) => dict[key] };
}
