import { BarcodeWorkspace } from "@/features/barcode-generator/components/barcode-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("barcode-generator");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="barcode-generator" />
      <BarcodeWorkspace />
      <ToolContext slug="barcode-generator" />
    </>
  );
}
