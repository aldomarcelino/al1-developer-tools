import { TextCleanerWorkspace } from "@/features/text-cleaner/components/text-cleaner-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("text-cleaner");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["textCleaner"]}>
      <ToolStructuredData slug="text-cleaner" />
      <TextCleanerWorkspace />
      <ToolContext slug="text-cleaner" />
    </I18nNamespaces>
  );
}
