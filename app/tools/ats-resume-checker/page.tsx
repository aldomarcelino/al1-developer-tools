import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { AtsWorkspace } from "@/features/ats-resume-checker/components/ats-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";

export const generateMetadata = localizedToolMetadata("ats-resume-checker");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="ats-resume-checker" />
      <AtsWorkspace />
      <ToolContext slug="ats-resume-checker" />
    </>
  );
}
