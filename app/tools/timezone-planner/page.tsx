import { TimezoneWorkspace } from "@/features/timezone-planner/components/timezone-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";
export const generateMetadata = localizedToolMetadata("timezone-planner");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["timezonePlanner"]}>
      <ToolStructuredData slug="timezone-planner" />
      <TimezoneWorkspace />
      <ToolContext slug="timezone-planner" />
    </I18nNamespaces>
  );
}
