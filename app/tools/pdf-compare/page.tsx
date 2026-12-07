import { PdfCompareWorkspace } from "@/features/pdf-compare/components/pdf-compare-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("pdf-compare");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="pdf-compare" />
      <PdfCompareWorkspace />
      <ToolContext slug="pdf-compare" />
    </>
  );
}
