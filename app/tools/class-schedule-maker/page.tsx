import { ScheduleWorkspace } from "@/features/class-schedule-maker/components/schedule-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("class-schedule-maker");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="class-schedule-maker" />
      <ScheduleWorkspace />
      <ToolContext slug="class-schedule-maker" />
    </>
  );
}
