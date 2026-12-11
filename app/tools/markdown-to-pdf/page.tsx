import { MarkdownToPdfWorkspace } from "@/features/markdown-to-pdf/components/markdown-to-pdf-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("markdown-to-pdf");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["markdownToPdf"]}>
      <ToolStructuredData slug="markdown-to-pdf" />
      <MarkdownToPdfWorkspace />
      <ToolContext slug="markdown-to-pdf" />
    </I18nNamespaces>
  );
}
