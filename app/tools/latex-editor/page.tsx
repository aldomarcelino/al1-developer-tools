import { ToolContext } from "@/components/cummon/tool-context";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { LatexWorkspace } from "@/features/latex-editor/components/latex-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";

export const generateMetadata = localizedToolMetadata("latex-editor");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="latex-editor" />
      <LatexWorkspace />
      <ToolContext slug="latex-editor" />
    </>
  );
}
