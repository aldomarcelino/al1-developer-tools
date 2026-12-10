import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { PlannerWorkspace } from "@/features/planner/components/planner-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";

export const generateMetadata = localizedToolMetadata("planner");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="planner" />
      <PlannerWorkspace />
      <ToolContext slug="planner" />
    </>
  );
}
