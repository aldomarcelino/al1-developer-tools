import { ToolContext } from "@/components/cummon/tool-context";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { LoremIpsumWorkspace } from "@/features/lorem-ipsum-generator/lorem-ipsum-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { I18nNamespaces } from "@/lib/i18n/scope";

const slug = "lorem-ipsum-generator";
export const generateMetadata = localizedToolMetadata(slug);

export default function Page() {
  return (
    <I18nNamespaces namespaces={["loremIpsum", "settings"]}>
      <ToolStructuredData slug={slug} />
      <LoremIpsumWorkspace />
      <ToolContext slug={slug} />
    </I18nNamespaces>
  );
}
