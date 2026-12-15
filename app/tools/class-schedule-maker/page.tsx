import { ScheduleWorkspace } from "@/features/class-schedule-maker/components/schedule-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("class-schedule-maker");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["classScheduleMaker", "planner", "settings"]}>
      <ToolStructuredData slug="class-schedule-maker" />
      <ScheduleWorkspace>
        <ToolContext slug="class-schedule-maker" />
      </ScheduleWorkspace>
    </I18nNamespaces>
  );
}
