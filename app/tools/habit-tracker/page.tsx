import { ToolContext } from "@/components/cummon/tool-context";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { HabitWorkspace } from "@/features/habit-tracker/components/habit-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";

export const generateMetadata = localizedToolMetadata("habit-tracker");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="habit-tracker" />
      <HabitWorkspace />
      <ToolContext slug="habit-tracker" />
    </>
  );
}
