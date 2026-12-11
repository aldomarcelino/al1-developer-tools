import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { InvoiceWorkspace } from "@/features/invoice-generator/components/invoice-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("invoice-generator");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["invoiceGenerator"]}>
      <ToolStructuredData slug="invoice-generator" />
      <InvoiceWorkspace />
      <ToolContext slug="invoice-generator" />
    </I18nNamespaces>
  );
}
