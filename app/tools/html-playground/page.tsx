import { HtmlPlaygroundWorkspace } from "@/features/html-playground/components/html-playground-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("html-playground");
export default function Page() {
  return (
    <>
      <ToolStructuredData slug="html-playground" />
      <HtmlPlaygroundWorkspace />
      <ToolContext slug="html-playground" />
    </>
  );
}
