import { TimestampWorkspace } from "@/features/timestamp-converter/components/timestamp-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("timestamp-converter");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["timestampConverter"]}>
      <ToolStructuredData slug="timestamp-converter" />
      <TimestampWorkspace />
      <ToolContext slug="timestamp-converter" />
    </I18nNamespaces>
  );
}
