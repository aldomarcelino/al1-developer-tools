import { FakeDataWorkspace } from "@/features/fake-data/components/fake-data-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";
export const generateMetadata = localizedToolMetadata("fake-data-generator");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["fakeData"]}>
      <ToolStructuredData slug="fake-data-generator" />
      <FakeDataWorkspace />
      <ToolContext slug="fake-data-generator" />
    </I18nNamespaces>
  );
}
