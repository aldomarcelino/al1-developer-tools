import { PdfToImageWorkspace } from "@/features/pdf-to-image/components/pdf-to-image-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("pdf-to-image");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="pdf-to-image" />
      <PdfToImageWorkspace />
      <ToolContext slug="pdf-to-image" />
    </>
  );
}
