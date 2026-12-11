import { SvgWorkspace } from "@/features/svg-optimizer/components/svg-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";
export const generateMetadata = localizedToolMetadata("svg-optimizer");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["svgOptimizer"]}>
      <ToolStructuredData slug="svg-optimizer" />
      <SvgWorkspace />
      <ToolContext slug="svg-optimizer" />
    </I18nNamespaces>
  );
}
