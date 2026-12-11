import { UnitWorkspace } from "@/features/unit-converter/components/unit-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";
export const generateMetadata = localizedToolMetadata("unit-converter");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["unitConverter"]}>
      <ToolStructuredData slug="unit-converter" />
      <UnitWorkspace />
      <ToolContext slug="unit-converter" />
    </I18nNamespaces>
  );
}
