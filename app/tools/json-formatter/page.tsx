import { Suspense } from "react";
import { JsonWorkspace } from "@/features/json-formatter/components/json-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("json-formatter");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["jsonFormatter"]}>
      <ToolStructuredData slug="json-formatter" />
      <Suspense>
        <JsonWorkspace />
      </Suspense>
      <ToolContext slug="json-formatter" />
    </I18nNamespaces>
  );
}
