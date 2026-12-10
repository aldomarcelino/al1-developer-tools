import { JsonPathWorkspace } from "@/features/json-path/components/jsonpath-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("json-path");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="json-path" />
      <JsonPathWorkspace />
      <ToolContext slug="json-path" />
    </>
  );
}
