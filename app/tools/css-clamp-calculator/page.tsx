import { CssClampWorkspace } from "@/features/css-clamp-calculator/components/css-clamp-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("css-clamp-calculator");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="css-clamp-calculator" />
      <CssClampWorkspace />
      <ToolContext slug="css-clamp-calculator" />
    </>
  );
}
