import { Base64Workspace } from "@/features/base64-url/components/base64-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("base64-url");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["base64Url"]}>
      <ToolStructuredData slug="base64-url" />
      <Base64Workspace />
      <ToolContext slug="base64-url" />
    </I18nNamespaces>
  );
}
