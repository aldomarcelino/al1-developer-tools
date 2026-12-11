import { PomodoroWorkspace } from "@/features/time-tools/pomodoro/pomodoro-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("pomodoro");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["settings"]}>
      <ToolStructuredData slug="pomodoro" />
      <PomodoroWorkspace />
      <ToolContext slug="pomodoro" />
    </I18nNamespaces>
  );
}
