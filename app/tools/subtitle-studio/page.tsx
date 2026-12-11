import { SubtitleStudioWorkspace } from "@/features/subtitle-studio/components/subtitle-studio-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("subtitle-studio");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["subtitleStudio"]}>
      <ToolStructuredData slug="subtitle-studio" />
      <SubtitleStudioWorkspace />
      <ToolContext slug="subtitle-studio" />
    </I18nNamespaces>
  );
}
