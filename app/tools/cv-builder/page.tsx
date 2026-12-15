import { ToolContext } from "@/components/cummon/tool-context";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { CvWorkspace } from "@/features/cv-builder/components/cv-workspace";
import { I18nNamespaces } from "@/lib/i18n/scope";
import { localizedToolMetadata } from "@/lib/seo/metadata";

export const generateMetadata = localizedToolMetadata("cv-builder");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["cvBuilder"]}>
      <ToolStructuredData slug="cv-builder" />
      <CvWorkspace />
      <ToolContext slug="cv-builder" />
    </I18nNamespaces>
  );
}
