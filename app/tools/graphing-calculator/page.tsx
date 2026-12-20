import { GraphingCalculatorWorkspace } from "@/features/graphing-calculator/components/graphing-calculator-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("graphing-calculator");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["graphingCalculator", "settings"]}>
      <ToolStructuredData slug="graphing-calculator" />
      <GraphingCalculatorWorkspace />
      <ToolContext slug="graphing-calculator" />
    </I18nNamespaces>
  );
}
