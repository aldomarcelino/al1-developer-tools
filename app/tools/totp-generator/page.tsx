import { TotpWorkspace } from "@/features/totp-generator/components/totp-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("totp-generator");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="totp-generator" />
      <TotpWorkspace />
      <ToolContext slug="totp-generator" />
    </>
  );
}
