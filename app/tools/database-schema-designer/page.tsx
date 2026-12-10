import { SchemaDesignerWorkspace } from "@/features/database-schema-designer/components/schema-designer-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("database-schema-designer");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="database-schema-designer" />
      <SchemaDesignerWorkspace />
      <ToolContext slug="database-schema-designer" />
    </>
  );
}
