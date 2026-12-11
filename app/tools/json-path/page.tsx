import { JsonPathWorkspace } from "@/features/json-path/components/jsonpath-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("json-path");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["jsonPath"]}>
      <ToolStructuredData slug="json-path" />
      <JsonPathWorkspace />
      <ToolContext slug="json-path" />
    </I18nNamespaces>
  );
}
