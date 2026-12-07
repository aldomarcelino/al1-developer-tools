import { RegexWorkspace } from "@/features/regex-tester/components/regex-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("regex-tester");
export default function Page() {
  return (
    <>
      <ToolStructuredData slug="regex-tester" />
      <RegexWorkspace />
      <ToolContext slug="regex-tester" />
    </>
  );
}
