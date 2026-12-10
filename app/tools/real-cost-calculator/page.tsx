import { RealCostWorkspace } from "@/features/real-cost-calculator/components/real-cost-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("real-cost-calculator");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="real-cost-calculator" />
      <RealCostWorkspace />
      <ToolContext slug="real-cost-calculator" />
    </>
  );
}
