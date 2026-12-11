import { StopwatchWorkspace } from "@/features/time-tools/stopwatch/stopwatch-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("stopwatch");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["settings"]}>
      <ToolStructuredData slug="stopwatch" />
      <StopwatchWorkspace />
      <ToolContext slug="stopwatch" />
    </I18nNamespaces>
  );
}
