import { ToolContext } from "@/components/cummon/tool-context";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { PasFotoWorkspace } from "@/features/pas-foto-studio/components/pas-foto-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("pas-foto-studio");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["pasFotoStudio"]}>
      <ToolStructuredData slug="pas-foto-studio" />
      <PasFotoWorkspace />
      <ToolContext slug="pas-foto-studio" />
    </I18nNamespaces>
  );
}
