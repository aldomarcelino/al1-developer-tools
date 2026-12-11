import { SubnetWorkspace } from "@/features/subnet-calculator/components/subnet-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("subnet-calculator");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["subnetCalculator"]}>
      <ToolStructuredData slug="subnet-calculator" />
      <SubnetWorkspace />
      <ToolContext slug="subnet-calculator" />
    </I18nNamespaces>
  );
}
