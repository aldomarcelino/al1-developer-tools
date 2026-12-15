import { RealCostWorkspace } from "@/features/real-cost-calculator/components/real-cost-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("real-cost-calculator");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["realCostCalculator"]}>
      <ToolStructuredData slug="real-cost-calculator" />
      <RealCostWorkspace>
        <ToolContext slug="real-cost-calculator" />
      </RealCostWorkspace>
    </I18nNamespaces>
  );
}
