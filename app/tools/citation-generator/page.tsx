import { CitationWorkspace } from "@/features/citation-generator/components/citation-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("citation-generator");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["citationGenerator", "settings"]}>
      <ToolStructuredData slug="citation-generator" />
      <CitationWorkspace />
      <ToolContext slug="citation-generator" />
    </I18nNamespaces>
  );
}
