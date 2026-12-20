import { PercentageWorkspace } from "@/features/percentage-calculator/components/percentage-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";
export const generateMetadata = localizedToolMetadata("percentage-calculator");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["percentageCalculator", "settings"]}>
      <ToolStructuredData slug="percentage-calculator" />
      <PercentageWorkspace />
      <ToolContext slug="percentage-calculator" />
    </I18nNamespaces>
  );
}
