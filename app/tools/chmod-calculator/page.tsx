import { ChmodWorkspace } from "@/features/chmod-calculator/components/chmod-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("chmod-calculator");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["chmodCalculator"]}>
      <ToolStructuredData slug="chmod-calculator" />
      <ChmodWorkspace />
      <ToolContext slug="chmod-calculator" />
    </I18nNamespaces>
  );
}
