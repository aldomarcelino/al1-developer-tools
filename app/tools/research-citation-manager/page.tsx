import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { ResearchWorkspace } from "@/features/research-manager/components/research-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("research-citation-manager");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["researchManager"]}>
      <ToolStructuredData slug="research-citation-manager" />
      <ResearchWorkspace />
      <ToolContext slug="research-citation-manager" />
    </I18nNamespaces>
  );
}
