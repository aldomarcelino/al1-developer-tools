import { SplitPptxWorkspace } from "@/features/pptx-tools/components/split-pptx-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("split-pptx");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["pptxTools"]}>
      <ToolStructuredData slug="split-pptx" />
      <SplitPptxWorkspace />
      <ToolContext slug="split-pptx" />
    </I18nNamespaces>
  );
}
