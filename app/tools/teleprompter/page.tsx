import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { TeleprompterWorkspace } from "@/features/teleprompter/components/teleprompter-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("teleprompter");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["settings", "teleprompter"]}>
      <ToolStructuredData slug="teleprompter" />
      <TeleprompterWorkspace />
      <ToolContext slug="teleprompter" />
    </I18nNamespaces>
  );
}
