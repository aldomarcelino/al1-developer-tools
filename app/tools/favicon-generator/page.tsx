import { FaviconWorkspace } from "@/features/favicon-generator/components/favicon-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("favicon-generator");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["faviconGenerator"]}>
      <ToolStructuredData slug="favicon-generator" />
      <FaviconWorkspace />
      <ToolContext slug="favicon-generator" />
    </I18nNamespaces>
  );
}
