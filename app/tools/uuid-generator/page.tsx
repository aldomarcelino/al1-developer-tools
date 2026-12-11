import { KeygenWorkspace } from "@/features/uuid-generator/components/keygen-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("uuid-generator");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["uuidGenerator"]}>
      <ToolStructuredData slug="uuid-generator" />
      <KeygenWorkspace />
      <ToolContext slug="uuid-generator" />
    </I18nNamespaces>
  );
}
