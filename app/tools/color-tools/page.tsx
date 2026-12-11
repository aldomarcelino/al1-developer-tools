import { ColorWorkspace } from "@/features/color-tools/components/color-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";
export const generateMetadata = localizedToolMetadata("color-tools");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["colorTools"]}>
      <ToolStructuredData slug="color-tools" />
      <ColorWorkspace />
      <ToolContext slug="color-tools" />
    </I18nNamespaces>
  );
}
