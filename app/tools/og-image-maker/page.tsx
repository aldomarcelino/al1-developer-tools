import { OgImageWorkspace } from "@/features/og-image-maker/components/og-image-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("og-image-maker");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["ogImageMaker"]}>
      <ToolStructuredData slug="og-image-maker" />
      <OgImageWorkspace />
      <ToolContext slug="og-image-maker" />
    </I18nNamespaces>
  );
}
