import { HtmlPlaygroundWorkspace } from "@/features/html-playground/components/html-playground-workspace";
import { toolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const metadata = toolMetadata("html-playground");
export default function Page() {
  return (
    <>
      <ToolStructuredData slug="html-playground" />
      <HtmlPlaygroundWorkspace />
      <ToolContext slug="html-playground" />
    </>
  );
}
