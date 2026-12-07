import { ToolContext } from "@/components/cummon/tool-context";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { CaptionWorkspace } from "@/features/caption-formatter/components/caption-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";

export const generateMetadata = localizedToolMetadata("caption-formatter");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="caption-formatter" />
      <CaptionWorkspace />
      <ToolContext slug="caption-formatter" />
    </>
  );
}
