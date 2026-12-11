import { YamlWorkspace } from "@/features/json-yaml-converter/components/yaml-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";
export const generateMetadata = localizedToolMetadata("json-yaml-converter");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["jsonYamlConverter"]}>
      <ToolStructuredData slug="json-yaml-converter" />
      <YamlWorkspace />
      <ToolContext slug="json-yaml-converter" />
    </I18nNamespaces>
  );
}
