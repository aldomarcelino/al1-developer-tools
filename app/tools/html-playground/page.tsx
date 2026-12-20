import { HtmlPlaygroundWorkspace } from "@/features/html-playground/components/html-playground-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("html-playground");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["codeToImage", "htmlPlayground"]}>
      <ToolStructuredData slug="html-playground" />
      <HtmlPlaygroundWorkspace />
      <ToolContext slug="html-playground" />
    </I18nNamespaces>
  );
}
