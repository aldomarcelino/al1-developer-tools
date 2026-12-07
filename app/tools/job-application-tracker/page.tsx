import { ToolContext } from "@/components/cummon/tool-context";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { TrackerWorkspace } from "@/features/job-application-tracker/components/tracker-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";

export const generateMetadata = localizedToolMetadata("job-application-tracker");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="job-application-tracker" />
      <TrackerWorkspace />
      <ToolContext slug="job-application-tracker" />
    </>
  );
}
