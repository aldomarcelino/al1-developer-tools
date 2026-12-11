import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { AtsWorkspace } from "@/features/ats-resume-checker/components/ats-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("ats-resume-checker");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["atsResumeChecker"]}>
      <ToolStructuredData slug="ats-resume-checker" />
      <AtsWorkspace />
      <ToolContext slug="ats-resume-checker" />
    </I18nNamespaces>
  );
}
