import { ToolContext } from "@/components/cummon/tool-context";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { TrackerWorkspace } from "@/features/job-application-tracker/components/tracker-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("job-application-tracker");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["jobApplicationTracker", "settings"]}>
      <ToolStructuredData slug="job-application-tracker" />
      <TrackerWorkspace />
      <ToolContext slug="job-application-tracker" />
    </I18nNamespaces>
  );
}
