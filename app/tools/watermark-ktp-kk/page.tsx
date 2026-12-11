import { ToolContext } from "@/components/cummon/tool-context";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { WatermarkWorkspace } from "@/features/watermark-ktp/components/watermark-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("watermark-ktp-kk");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["watermarkKtp"]}>
      <ToolStructuredData slug="watermark-ktp-kk" />
      <WatermarkWorkspace
        toolContext={<ToolContext slug="watermark-ktp-kk" />}
      />
    </I18nNamespaces>
  );
}
