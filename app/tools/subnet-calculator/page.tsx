import { SubnetWorkspace } from "@/features/subnet-calculator/components/subnet-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("subnet-calculator");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="subnet-calculator" />
      <SubnetWorkspace />
      <ToolContext slug="subnet-calculator" />
    </>
  );
}
