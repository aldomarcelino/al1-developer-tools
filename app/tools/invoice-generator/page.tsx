import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { InvoiceWorkspace } from "@/features/invoice-generator/components/invoice-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";

export const generateMetadata = localizedToolMetadata("invoice-generator");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="invoice-generator" />
      <InvoiceWorkspace />
      <ToolContext slug="invoice-generator" />
    </>
  );
}
