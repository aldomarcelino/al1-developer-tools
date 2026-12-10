import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { TeleprompterWorkspace } from "@/features/teleprompter/components/teleprompter-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";

export const generateMetadata = localizedToolMetadata("teleprompter");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="teleprompter" />
      <TeleprompterWorkspace />
      <ToolContext slug="teleprompter" />
    </>
  );
}
