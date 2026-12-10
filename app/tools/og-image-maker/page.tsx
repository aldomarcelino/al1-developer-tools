import { OgImageWorkspace } from "@/features/og-image-maker/components/og-image-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("og-image-maker");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="og-image-maker" />
      <OgImageWorkspace />
      <ToolContext slug="og-image-maker" />
    </>
  );
}
