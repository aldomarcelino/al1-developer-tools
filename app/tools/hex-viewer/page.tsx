import { HexViewerWorkspace } from "@/features/hex-viewer/components/hex-viewer-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("hex-viewer");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="hex-viewer" />
      <HexViewerWorkspace />
      <ToolContext slug="hex-viewer" />
    </>
  );
}
