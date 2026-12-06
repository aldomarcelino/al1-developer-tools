import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { ZipWorkspace } from "@/features/zip-tool/components/zip-workspace";
import { toolMetadata } from "@/lib/seo/metadata";

export const metadata = toolMetadata("zip-tool");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="zip-tool" />
      <ZipWorkspace />
      <ToolContext slug="zip-tool" />
    </>
  );
}
