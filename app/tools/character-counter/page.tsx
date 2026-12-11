import { CharacterCounterWorkspace } from "@/features/character-counter/components/character-counter-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("character-counter");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["characterCounter"]}>
      <ToolStructuredData slug="character-counter" />
      <CharacterCounterWorkspace />
      <ToolContext slug="character-counter" />
    </I18nNamespaces>
  );
}
