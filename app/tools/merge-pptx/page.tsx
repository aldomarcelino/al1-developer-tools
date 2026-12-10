import { MergePptxWorkspace } from "@/features/pptx-tools/components/merge-pptx-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("merge-pptx");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="merge-pptx" />
      <MergePptxWorkspace />
      <ToolContext slug="merge-pptx" />
    </>
  );
}
