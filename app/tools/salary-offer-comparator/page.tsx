import { SalaryComparatorWorkspace } from "@/features/salary-offer-comparator/components/salary-comparator-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("salary-offer-comparator");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["salaryComparator"]}>
      <ToolStructuredData slug="salary-offer-comparator" />
      <SalaryComparatorWorkspace />
      <ToolContext slug="salary-offer-comparator" />
    </I18nNamespaces>
  );
}
