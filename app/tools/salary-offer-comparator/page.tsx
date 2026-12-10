import { SalaryComparatorWorkspace } from "@/features/salary-offer-comparator/components/salary-comparator-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("salary-offer-comparator");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="salary-offer-comparator" />
      <SalaryComparatorWorkspace />
      <ToolContext slug="salary-offer-comparator" />
    </>
  );
}
