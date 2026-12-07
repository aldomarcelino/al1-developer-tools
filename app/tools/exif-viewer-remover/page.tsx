import { ExifWorkspace } from "@/features/exif-viewer-remover/components/exif-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("exif-viewer-remover");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="exif-viewer-remover" />
      <ExifWorkspace />
      <ToolContext slug="exif-viewer-remover" />
    </>
  );
}
