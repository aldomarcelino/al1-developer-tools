import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { GpaWorkspace } from "@/features/gpa-ipk-simulator/components/gpa-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";

export const generateMetadata = localizedToolMetadata("gpa-ipk-simulator");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="gpa-ipk-simulator" />
      <GpaWorkspace />
      <ToolContext slug="gpa-ipk-simulator" />
    </>
  );
}
