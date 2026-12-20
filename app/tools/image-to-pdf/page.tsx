import { ImagePdfWorkspace } from "@/features/image-to-pdf/components/image-pdf-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";
export const generateMetadata = localizedToolMetadata("image-to-pdf");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["imagePdf", "settings"]}>
      <ToolStructuredData slug="image-to-pdf" />
      <ImagePdfWorkspace />
      <ToolContext slug="image-to-pdf" />
    </I18nNamespaces>
  );
}
