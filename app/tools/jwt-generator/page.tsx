import { JwtGeneratorWorkspace } from "@/features/jwt-generator/components/jwt-generator-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("jwt-generator");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="jwt-generator" />
      <JwtGeneratorWorkspace />
      <ToolContext slug="jwt-generator" />
    </>
  );
}
