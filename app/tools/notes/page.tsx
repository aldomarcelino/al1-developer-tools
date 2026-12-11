import { NotesWorkspace } from "@/features/notes/components/notes-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";
export const generateMetadata = localizedToolMetadata("notes");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["notesApp"]}>
      <ToolStructuredData slug="notes" />
      <NotesWorkspace />
      <ToolContext slug="notes" />
    </I18nNamespaces>
  );
}
