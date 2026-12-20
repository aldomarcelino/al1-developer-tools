import { ImageCompressorWorkspace } from "@/features/image-compressor/components/image-compressor-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("image-compressor");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["imageCompressor", "settings"]}>
      <ToolStructuredData slug="image-compressor" />
      <ImageCompressorWorkspace />
      <ToolContext slug="image-compressor" />
    </I18nNamespaces>
  );
}
