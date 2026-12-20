import { HashWorkspace } from "@/features/hash-generator/components/hash-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";
export const generateMetadata = localizedToolMetadata("hash-generator");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["hashGenerator", "settings"]}>
      <ToolStructuredData slug="hash-generator" />
      <HashWorkspace />
      <ToolContext slug="hash-generator" />
    </I18nNamespaces>
  );
}
