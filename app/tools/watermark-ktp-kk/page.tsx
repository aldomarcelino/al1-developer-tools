import { ToolContext } from "@/components/cummon/tool-context";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { WatermarkWorkspace } from "@/features/watermark-ktp/components/watermark-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";

export const generateMetadata = localizedToolMetadata("watermark-ktp-kk");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="watermark-ktp-kk" />
      <WatermarkWorkspace />
      <ToolContext slug="watermark-ktp-kk" />
    </>
  );
}
