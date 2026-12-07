import { JsonWorkspace } from "@/features/json-formatter/components/json-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("json-formatter");
export default function Page() {
  return (
    <>
      <ToolStructuredData slug="json-formatter" />
      <JsonWorkspace />
      <ToolContext slug="json-formatter" />
    </>
  );
}
