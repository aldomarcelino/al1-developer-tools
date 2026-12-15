import { ToolContext } from "@/components/cummon/tool-context";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { PlannerWorkspace } from "@/features/graduation-planner/components/planner-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("graduation-thesis-planner");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["graduationPlanner"]}>
      <ToolStructuredData slug="graduation-thesis-planner" />
      <PlannerWorkspace>
        <ToolContext slug="graduation-thesis-planner" />
      </PlannerWorkspace>
    </I18nNamespaces>
  );
}
