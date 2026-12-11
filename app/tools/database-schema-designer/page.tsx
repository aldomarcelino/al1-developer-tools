import { SchemaDesignerWorkspace } from "@/features/database-schema-designer/components/schema-designer-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("database-schema-designer");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["databaseSchemaDesigner"]}>
      <ToolStructuredData slug="database-schema-designer" />
      <SchemaDesignerWorkspace
        toolContext={<ToolContext slug="database-schema-designer" />}
      />
    </I18nNamespaces>
  );
}
