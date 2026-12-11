import { SqlWorkspace } from "@/features/sql-formatter/components/sql-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("sql-formatter");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["sqlFormatter"]}>
      <ToolStructuredData slug="sql-formatter" />
      <SqlWorkspace />
      <ToolContext slug="sql-formatter" />
    </I18nNamespaces>
  );
}
