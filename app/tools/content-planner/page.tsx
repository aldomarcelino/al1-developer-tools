import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { ContentWorkspaceShell } from "@/features/content-planner/components/content-workspace";
import { I18nNamespaces } from "@/lib/i18n/scope";
import { localizedToolMetadata } from "@/lib/seo/metadata";

export const generateMetadata = localizedToolMetadata("content-planner");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["contentPlanner"]}>
      <ToolStructuredData slug="content-planner" />
      <ContentWorkspaceShell>
        <ToolContext slug="content-planner" />
      </ContentWorkspaceShell>
    </I18nNamespaces>
  );
}
