import { MergePptxWorkspace } from "@/features/pptx-tools/components/merge-pptx-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("merge-pptx");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["pptxTools"]}>
      <ToolStructuredData slug="merge-pptx" />
      <MergePptxWorkspace />
      <ToolContext slug="merge-pptx" />
    </I18nNamespaces>
  );
}
