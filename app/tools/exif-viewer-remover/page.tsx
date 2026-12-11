import { ExifWorkspace } from "@/features/exif-viewer-remover/components/exif-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("exif-viewer-remover");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["exifViewerRemover"]}>
      <ToolStructuredData slug="exif-viewer-remover" />
      <ExifWorkspace />
      <ToolContext slug="exif-viewer-remover" />
    </I18nNamespaces>
  );
}
