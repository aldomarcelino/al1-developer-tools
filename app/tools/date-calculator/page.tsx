import { DateWorkspace } from "@/features/date-calculator/components/date-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";
export const generateMetadata = localizedToolMetadata("date-calculator");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["dateCalculator"]}>
      <ToolStructuredData slug="date-calculator" />
      <DateWorkspace />
      <ToolContext slug="date-calculator" />
    </I18nNamespaces>
  );
}
