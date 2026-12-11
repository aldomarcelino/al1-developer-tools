import { ToolContext } from "@/components/cummon/tool-context";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { PdfCompressorWorkspace } from "@/features/pdf-compressor/pdf-compressor-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { I18nNamespaces } from "@/lib/i18n/scope";

const slug = "pdf-compressor";
export const generateMetadata = localizedToolMetadata(slug);

export default function Page() {
  return (
    <I18nNamespaces namespaces={["pdfCompressor"]}>
      <ToolStructuredData slug={slug} />
      <PdfCompressorWorkspace />
      <ToolContext slug={slug} />
    </I18nNamespaces>
  );
}
