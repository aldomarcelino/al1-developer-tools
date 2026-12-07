import { ScientificCalculatorWorkspace } from "@/features/scientific-calculator/components/scientific-calculator-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("scientific-calculator");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="scientific-calculator" />
      <ScientificCalculatorWorkspace />
      <ToolContext slug="scientific-calculator" />
    </>
  );
}
