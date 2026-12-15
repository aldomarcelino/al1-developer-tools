import { ToolContext } from "@/components/cummon/tool-context";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { InterviewWorkspace } from "@/features/interview-studio/components/interview-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("interview-preparation-studio");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["interviewStudio"]}>
      <ToolStructuredData slug="interview-preparation-studio" />
      <InterviewWorkspace>
        <ToolContext slug="interview-preparation-studio" />
      </InterviewWorkspace>
    </I18nNamespaces>
  );
}
