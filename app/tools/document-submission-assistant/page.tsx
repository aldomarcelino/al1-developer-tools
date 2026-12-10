import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { SubmissionWorkspace } from "@/features/document-submission/components/submission-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";

export const generateMetadata = localizedToolMetadata("document-submission-assistant");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="document-submission-assistant" />
      <SubmissionWorkspace />
      <ToolContext slug="document-submission-assistant" />
    </>
  );
}
