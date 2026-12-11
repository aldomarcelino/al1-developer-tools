import { ScreenshotStudioWorkspace } from "@/features/screenshot-studio/components/screenshot-studio-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("screenshot-studio");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["screenshotStudio", "settings"]}>
      <ToolStructuredData slug="screenshot-studio" />
      <ScreenshotStudioWorkspace
        toolContext={<ToolContext slug="screenshot-studio" />}
      />
    </I18nNamespaces>
  );
}
