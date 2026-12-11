import { CurlWorkspace } from "@/features/curl-to-code/components/curl-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("curl-to-code");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["curlToCode"]}>
      <ToolStructuredData slug="curl-to-code" />
      <CurlWorkspace />
      <ToolContext slug="curl-to-code" />
    </I18nNamespaces>
  );
}
