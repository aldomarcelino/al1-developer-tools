import { KeygenWorkspace } from "@/features/uuid-generator/components/keygen-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("uuid-generator");
export default function Page() {
  return (
    <>
      <ToolStructuredData slug="uuid-generator" />
      <KeygenWorkspace />
      <ToolContext slug="uuid-generator" />
    </>
  );
}
