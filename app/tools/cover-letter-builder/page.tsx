import { CoverLetterWorkspace } from "@/features/cover-letter-builder/components/cover-letter-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("cover-letter-builder");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["coverLetterBuilder"]}>
      <ToolStructuredData slug="cover-letter-builder" />
      <CoverLetterWorkspace />
      <ToolContext slug="cover-letter-builder" />
    </I18nNamespaces>
  );
}
