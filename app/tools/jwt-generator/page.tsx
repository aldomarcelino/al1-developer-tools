import { JwtGeneratorWorkspace } from "@/features/jwt-generator/components/jwt-generator-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("jwt-generator");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["jwtGenerator"]}>
      <ToolStructuredData slug="jwt-generator" />
      <JwtGeneratorWorkspace />
      <ToolContext slug="jwt-generator" />
    </I18nNamespaces>
  );
}
