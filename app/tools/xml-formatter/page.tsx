import { XmlWorkspace } from "@/features/xml-formatter/components/xml-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("xml-formatter");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["xmlFormatter"]}>
      <ToolStructuredData slug="xml-formatter" />
      <XmlWorkspace />
      <ToolContext slug="xml-formatter" />
    </I18nNamespaces>
  );
}
