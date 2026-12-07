import { QaWorkspace } from "@/features/qa-bug-report/components/qa-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
export const generateMetadata = localizedToolMetadata("qa-bug-report");
export default function Page() {
  return (
    <>
      <ToolStructuredData slug="qa-bug-report" />
      <QaWorkspace />
      <ToolContext slug="qa-bug-report" />
    </>
  );
}
