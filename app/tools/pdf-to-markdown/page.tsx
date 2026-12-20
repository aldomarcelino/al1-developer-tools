import { PdfToMarkdownWorkspace } from "@/features/pdf-to-markdown/components/pdf-to-markdown-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

const slug = "pdf-to-markdown";
export const generateMetadata = localizedToolMetadata(slug);

export default function Page() {
  return (
    <I18nNamespaces namespaces={["markdownEditor", "pdfToMarkdown"]}>
      <ToolStructuredData slug={slug} />
      <PdfToMarkdownWorkspace />
      <ToolContext slug={slug} />
    </I18nNamespaces>
  );
}
