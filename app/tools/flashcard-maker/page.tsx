import { FlashcardWorkspace } from "@/features/flashcard-maker/components/flashcard-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("flashcard-maker");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="flashcard-maker" />
      <FlashcardWorkspace />
      <ToolContext slug="flashcard-maker" />
    </>
  );
}
