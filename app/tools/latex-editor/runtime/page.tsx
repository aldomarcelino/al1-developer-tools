import type { Metadata } from "next";
import { LatexRuntime } from "@/features/latex-editor/components/latex-runtime";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Page() {
  return (
    <I18nNamespaces namespaces={["latexEditor"]}>
      <LatexRuntime />
    </I18nNamespaces>
  );
}
