import { CodeToImageWorkspace } from "@/features/code-to-image/components/code-to-image-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("code-to-image");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["codeToImage"]}>
      <ToolStructuredData slug="code-to-image" />
      <CodeToImageWorkspace />
      <ToolContext slug="code-to-image" />
    </I18nNamespaces>
  );
}
