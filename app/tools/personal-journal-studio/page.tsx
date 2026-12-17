import { ToolContext } from "@/components/cummon/tool-context";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { JournalWorkspace } from "@/features/journal-studio/components/journal-workspace";
import { I18nNamespaces } from "@/lib/i18n/scope";
import { localizedToolMetadata } from "@/lib/seo/metadata";

export const generateMetadata = localizedToolMetadata("personal-journal-studio");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["journalStudio"]}>
      <ToolStructuredData slug="personal-journal-studio" />
      <JournalWorkspace>
        <ToolContext slug="personal-journal-studio" />
      </JournalWorkspace>
    </I18nNamespaces>
  );
}
