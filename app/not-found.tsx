import type { Metadata } from "next";
import { NotFoundPage } from "@/features/not-found/components/not-found-page";

import { loadNamespace } from "@/lib/i18n/dictionaries";
import { getRequestLocale } from "@/lib/i18n/request";
import { I18nNamespaces } from "@/lib/i18n/scope";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getRequestLocale();
  const notFoundCopy = await loadNamespace(locale, "notFound");
  return { title: notFoundCopy.label, robots: { index: false, follow: true } };
}

export default function NotFound() {
  return (
    <I18nNamespaces namespaces={["notFound"]}>
      <NotFoundPage />
    </I18nNamespaces>
  );
}
