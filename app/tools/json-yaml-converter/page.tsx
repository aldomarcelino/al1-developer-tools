import { YamlWorkspace } from "@/features/json-yaml-converter/components/yaml-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
export const generateMetadata = localizedToolMetadata("json-yaml-converter");
export default function Page() {
  return (
    <>
      <ToolStructuredData slug="json-yaml-converter" />
      <YamlWorkspace />
      <ToolContext slug="json-yaml-converter" />
    </>
  );
}
