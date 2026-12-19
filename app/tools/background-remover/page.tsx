import { ToolContext } from "@/components/cummon/tool-context";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { BackgroundRemover } from "@/features/background-remover/background-remover";
import { I18nNamespaces } from "@/lib/i18n/scope";
import { localizedToolMetadata } from "@/lib/seo/metadata";

export const generateMetadata = localizedToolMetadata("background-remover");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["backgroundRemover"]}>
      <ToolStructuredData slug="background-remover" />
      <BackgroundRemover />
      <ToolContext slug="background-remover" />
    </I18nNamespaces>
  );
}
