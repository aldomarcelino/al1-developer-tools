import { QrCodeWorkspace } from "@/features/qr-code-generator/components/qr-code-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("qr-code-generator");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["qrCodeGenerator"]}>
      <ToolStructuredData slug="qr-code-generator" />
      <QrCodeWorkspace />
      <ToolContext slug="qr-code-generator" />
    </I18nNamespaces>
  );
}
