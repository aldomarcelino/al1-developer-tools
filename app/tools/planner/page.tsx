import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { PlannerWorkspace } from "@/features/planner/components/planner-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("planner");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["planner"]}>
      <ToolStructuredData slug="planner" />
      <PlannerWorkspace>
        <ToolContext slug="planner" />
      </PlannerWorkspace>
    </I18nNamespaces>
  );
}
