import { ColorPaletteWorkspace } from "@/features/color-palette/components/color-palette-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("color-palette");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["colorTools"]}>
      <ToolStructuredData slug="color-palette" />
      <ColorPaletteWorkspace />
      <ToolContext slug="color-palette" />
    </I18nNamespaces>
  );
}
