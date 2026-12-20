import { ResizerWorkspace } from "@/features/image-resizer/components/resizer-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("image-resizer");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["imageResizer", "imageResizerEditor"]}>
      <ToolStructuredData slug="image-resizer" />
      <ResizerWorkspace />
      <ToolContext slug="image-resizer" />
    </I18nNamespaces>
  );
}
