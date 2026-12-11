import { IpWorkspace } from "@/features/ip-inspector/components/ip-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";
export const generateMetadata = localizedToolMetadata("ip-inspector");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["ipInspector"]}>
      <ToolStructuredData slug="ip-inspector" />
      <IpWorkspace />
      <ToolContext slug="ip-inspector" />
    </I18nNamespaces>
  );
}
