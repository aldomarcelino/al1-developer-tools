import { Suspense } from "react";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { HolidayLeaveWorkspace } from "@/features/holiday-leave-planner/components/workspace";
import { I18nNamespaces } from "@/lib/i18n/scope";
import { localizedToolMetadata } from "@/lib/seo/metadata";

export const generateMetadata = localizedToolMetadata("holiday-leave-planner");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["holidayLeavePlanner"]}>
      <ToolStructuredData slug="holiday-leave-planner" />
      <Suspense>
        <HolidayLeaveWorkspace />
      </Suspense>
      <ToolContext slug="holiday-leave-planner" />
    </I18nNamespaces>
  );
}
