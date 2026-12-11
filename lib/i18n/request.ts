import { cookies, headers } from "next/headers";
import { cache } from "react";
import { LOCALE_COOKIE_NAME } from "./config";
import { resolveRequestLocale } from "./locale";
import { loadCommonDictionary } from "./dictionaries";

export const getRequestLocale = cache(async () => {
  const [requestHeaders, cookieStore] = await Promise.all([headers(), cookies()]);
  const cookieLocale = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
  return resolveRequestLocale(requestHeaders, cookieLocale);
});

export const getRequestMessages = cache(async () => {
  const selection = await getRequestLocale();
  return { ...selection, messages: await loadCommonDictionary(selection.locale) };
});
