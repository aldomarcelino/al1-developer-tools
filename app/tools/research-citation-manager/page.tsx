import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { ResearchWorkspace } from "@/features/research-manager/components/research-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";

export const generateMetadata = localizedToolMetadata("research-citation-manager");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="research-citation-manager" />
      <ResearchWorkspace />
      <ToolContext slug="research-citation-manager" />
    </>
  );
}
