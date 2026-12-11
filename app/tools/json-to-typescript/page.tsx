import { JsonToTsWorkspace } from "@/features/json-to-typescript/components/json-to-ts-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("json-to-typescript");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["jsonToTypescript"]}>
      <ToolStructuredData slug="json-to-typescript" />
      <JsonToTsWorkspace />
      <ToolContext slug="json-to-typescript" />
    </I18nNamespaces>
  );
}
