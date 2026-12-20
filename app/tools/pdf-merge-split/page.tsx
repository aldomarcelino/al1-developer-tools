import { PdfWorkspace } from "@/features/pdf-merge-split/components/pdf-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";
export const generateMetadata = localizedToolMetadata("pdf-merge-split");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["pdfMerge", "pdfScanInterleave", "settings"]}>
      <ToolStructuredData slug="pdf-merge-split" />
      <PdfWorkspace />
      <ToolContext slug="pdf-merge-split" />
    </I18nNamespaces>
  );
}
