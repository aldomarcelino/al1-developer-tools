import { HashWorkspace } from "@/features/hash-generator/components/hash-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
export const generateMetadata = localizedToolMetadata("hash-generator");
export default function Page() {
  return (
    <>
      <ToolStructuredData slug="hash-generator" />
      <HashWorkspace />
      <ToolContext slug="hash-generator" />
    </>
  );
}
