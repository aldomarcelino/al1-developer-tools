import { RegexWorkspace } from "@/features/regex-tester/components/regex-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("regex-tester");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["regexTester"]}>
      <ToolStructuredData slug="regex-tester" />
      <RegexWorkspace />
      <ToolContext slug="regex-tester" />
    </I18nNamespaces>
  );
}
