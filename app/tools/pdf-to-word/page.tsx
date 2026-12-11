import { PdfToWordWorkspace } from "@/features/pdf-to-word/components/pdf-to-word-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("pdf-to-word");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["pdfToWord"]}>
      <ToolStructuredData slug="pdf-to-word" />
      <PdfToWordWorkspace />
      <ToolContext slug="pdf-to-word" />
    </I18nNamespaces>
  );
}
