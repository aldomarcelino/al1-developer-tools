import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { ZipWorkspace } from "@/features/zip-tool/components/zip-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("zip-tool");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["zipTool"]}>
      <ToolStructuredData slug="zip-tool" />
      <ZipWorkspace defaultMode="create" />
      <ToolContext slug="zip-tool" />
    </I18nNamespaces>
  );
}
