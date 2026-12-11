import { KeyPairWorkspace } from "@/features/key-pair-generator/components/key-pair-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("key-pair-generator");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["keyPairGenerator"]}>
      <ToolStructuredData slug="key-pair-generator" />
      <KeyPairWorkspace />
      <ToolContext slug="key-pair-generator" />
    </I18nNamespaces>
  );
}
