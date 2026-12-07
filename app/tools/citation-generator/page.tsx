import { CitationWorkspace } from "@/features/citation-generator/components/citation-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("citation-generator");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="citation-generator" />
      <CitationWorkspace />
      <ToolContext slug="citation-generator" />
    </>
  );
}
