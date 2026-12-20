import { ScreenRecorderWorkspace } from "@/features/screen-recorder/components/screen-recorder-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("screen-recorder");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["recorderGuide", "recorderWorkspace", "screenRecorder"]}>
      <ToolStructuredData slug="screen-recorder" />
      <ScreenRecorderWorkspace />
      <ToolContext slug="screen-recorder" />
    </I18nNamespaces>
  );
}
