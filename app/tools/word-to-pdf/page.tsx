import { WordToPdfWorkspace } from "@/features/word-to-pdf/components/word-to-pdf-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("word-to-pdf");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["wordToPdf"]}>
      <ToolStructuredData slug="word-to-pdf" />
      <WordToPdfWorkspace />
      <ToolContext slug="word-to-pdf" />
    </I18nNamespaces>
  );
}
