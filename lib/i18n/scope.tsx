import type { ReactNode } from "react";
import { loadNamespaces, type NamespaceName } from "./dictionaries";
import { getRequestLocale } from "./request";
import { I18nScopeProvider } from "./scope-provider";

export async function I18nNamespaces({
  namespaces,
  children,
}: {
  namespaces: readonly NamespaceName[];
  children: ReactNode;
}) {
  const { locale } = await getRequestLocale();
  const messages = await loadNamespaces(locale, namespaces);
  return <I18nScopeProvider messages={messages}>{children}</I18nScopeProvider>;
}
