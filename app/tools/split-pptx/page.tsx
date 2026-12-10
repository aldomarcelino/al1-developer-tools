import { SplitPptxWorkspace } from "@/features/pptx-tools/components/split-pptx-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("split-pptx");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="split-pptx" />
      <SplitPptxWorkspace />
      <ToolContext slug="split-pptx" />
    </>
  );
}
