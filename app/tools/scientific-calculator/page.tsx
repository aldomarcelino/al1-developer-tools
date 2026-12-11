import { ScientificCalculatorWorkspace } from "@/features/scientific-calculator/components/scientific-calculator-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("scientific-calculator");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["scientificCalculator"]}>
      <ToolStructuredData slug="scientific-calculator" />
      <ScientificCalculatorWorkspace />
      <ToolContext slug="scientific-calculator" />
    </I18nNamespaces>
  );
}
