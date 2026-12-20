import { PdfCompareWorkspace } from "@/features/pdf-compare/components/pdf-compare-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("pdf-compare");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["pdfCompare", "settings"]}>
      <ToolStructuredData slug="pdf-compare" />
      <PdfCompareWorkspace />
      <ToolContext slug="pdf-compare" />
    </I18nNamespaces>
  );
}
