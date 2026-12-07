import { ScreenshotStudioWorkspace } from "@/features/screenshot-studio/components/screenshot-studio-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("screenshot-studio");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="screenshot-studio" />
      <ScreenshotStudioWorkspace />
      <ToolContext slug="screenshot-studio" />
    </>
  );
}
