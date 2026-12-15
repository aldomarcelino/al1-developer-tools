import { ToolContext } from "@/components/cummon/tool-context";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { HabitWorkspace } from "@/features/habit-tracker/components/habit-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("habit-tracker");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["habitTracker"]}>
      <ToolStructuredData slug="habit-tracker" />
      <HabitWorkspace>
        <ToolContext slug="habit-tracker" />
      </HabitWorkspace>
    </I18nNamespaces>
  );
}
