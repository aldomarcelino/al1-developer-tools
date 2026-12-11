import { HeicWorkspace } from "@/features/heic-converter/components/heic-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("heic-to-jpg");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["heicConverter"]}>
      <ToolStructuredData slug="heic-to-jpg" />
      <HeicWorkspace />
      <ToolContext slug="heic-to-jpg" />
    </I18nNamespaces>
  );
}
