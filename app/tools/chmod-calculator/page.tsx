import { ChmodWorkspace } from "@/features/chmod-calculator/components/chmod-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("chmod-calculator");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="chmod-calculator" />
      <ChmodWorkspace />
      <ToolContext slug="chmod-calculator" />
    </>
  );
}
