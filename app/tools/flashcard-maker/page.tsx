import { FlashcardWorkspace } from "@/features/flashcard-maker/components/flashcard-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("flashcard-maker");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["flashcardMaker"]}>
      <ToolStructuredData slug="flashcard-maker" />
      <FlashcardWorkspace>
        <ToolContext slug="flashcard-maker" />
      </FlashcardWorkspace>
    </I18nNamespaces>
  );
}
