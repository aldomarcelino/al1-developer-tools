import { GraphingCalculatorWorkspace } from "@/features/graphing-calculator/components/graphing-calculator-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("graphing-calculator");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="graphing-calculator" />
      <GraphingCalculatorWorkspace />
      <ToolContext slug="graphing-calculator" />
    </>
  );
}
