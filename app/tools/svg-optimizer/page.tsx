import { SvgWorkspace } from "@/features/svg-optimizer/components/svg-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
export const generateMetadata = localizedToolMetadata("svg-optimizer");
export default function Page() {
  return (
    <>
      <ToolStructuredData slug="svg-optimizer" />
      <SvgWorkspace />
      <ToolContext slug="svg-optimizer" />
    </>
  );
}
