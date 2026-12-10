import { FaviconWorkspace } from "@/features/favicon-generator/components/favicon-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("favicon-generator");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="favicon-generator" />
      <FaviconWorkspace />
      <ToolContext slug="favicon-generator" />
    </>
  );
}
