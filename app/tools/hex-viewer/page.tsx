import { HexViewerWorkspace } from "@/features/hex-viewer/components/hex-viewer-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("hex-viewer");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["hexViewer", "notFound"]}>
      <ToolStructuredData slug="hex-viewer" />
      <HexViewerWorkspace />
      <ToolContext slug="hex-viewer" />
    </I18nNamespaces>
  );
}
