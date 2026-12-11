import { PdfToImageWorkspace } from "@/features/pdf-to-image/components/pdf-to-image-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("pdf-to-image");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["pdfToImage"]}>
      <ToolStructuredData slug="pdf-to-image" />
      <PdfToImageWorkspace />
      <ToolContext slug="pdf-to-image" />
    </I18nNamespaces>
  );
}
