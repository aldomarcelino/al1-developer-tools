import { ToolContext } from "@/components/cummon/tool-context";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { UtmWorkspace } from "@/features/utm-link-builder/components/utm-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";

export const generateMetadata = localizedToolMetadata("utm-link-builder");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="utm-link-builder" />
      <UtmWorkspace />
      <ToolContext slug="utm-link-builder" />
    </>
  );
}
