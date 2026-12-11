import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { GpaWorkspace } from "@/features/gpa-ipk-simulator/components/gpa-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("gpa-ipk-simulator");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["gpaIpkSimulator"]}>
      <ToolStructuredData slug="gpa-ipk-simulator" />
      <GpaWorkspace />
      <ToolContext slug="gpa-ipk-simulator" />
    </I18nNamespaces>
  );
}
