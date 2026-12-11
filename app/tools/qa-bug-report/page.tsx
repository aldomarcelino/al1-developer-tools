import { QaWorkspace } from "@/features/qa-bug-report/components/qa-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";
export const generateMetadata = localizedToolMetadata("qa-bug-report");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["qaBugReport"]}>
      <ToolStructuredData slug="qa-bug-report" />
      <QaWorkspace />
      <ToolContext slug="qa-bug-report" />
    </I18nNamespaces>
  );
}
