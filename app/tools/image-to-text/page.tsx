import { ImageToTextWorkspace } from "@/features/image-to-text/components/image-to-text-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("image-to-text");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["imageToText"]}>
      <ToolStructuredData slug="image-to-text" />
      <ImageToTextWorkspace />
      <ToolContext slug="image-to-text" />
    </I18nNamespaces>
  );
}
